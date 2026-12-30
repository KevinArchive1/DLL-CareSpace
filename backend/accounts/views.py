import logging

from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from booking.services import notify_new_account

from .models import AdminActivity, PasswordResetRequest
from .permissions import IsAdmin
from .serializers import (
    AdminAccountSerializer,
    AdminActivitySerializer,
    AdminPasswordRequestSerializer,
    AdminPasswordSetSerializer,
    ChangePasswordSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    RegisterSerializer,
    UserSerializer,
)

User = get_user_model()
logger = logging.getLogger(__name__)

# One reply for every reset request. It never says if the email has an account.
PASSWORD_RESET_SENT = (
    "Your request went to the admin. "
    "If the email belongs to an account, the admin sees the account and sets a new password."
)
PASSWORD_RESET_BAD_LINK = (
    "This reset link is not valid or has expired. Ask for a new link."
)


class LoginThrottle(AnonRateThrottle):
    scope = "login"


class RegisterThrottle(AnonRateThrottle):
    scope = "register"


class PasswordResetThrottle(AnonRateThrottle):
    scope = "password_reset"


def revoke_refresh_tokens(user):
    """Sign out every other session after a password change."""
    from rest_framework_simplejwt.token_blacklist.models import OutstandingToken

    for outstanding in OutstandingToken.objects.filter(user=user):
        try:
            RefreshToken(outstanding.token).blacklist()
        except TokenError:
            continue


class LoginView(TokenObtainPairView):
    permission_classes = [AllowAny]
    throttle_classes = [LoginThrottle]


class RefreshView(TokenRefreshView):
    permission_classes = [AllowAny]
    throttle_classes = [LoginThrottle]


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh = request.data.get("refresh")
        if not refresh:
            raise ValidationError({"refresh": "This field is required."})
        try:
            token = RefreshToken(refresh)
            if str(token["user_id"]) != str(request.user.pk):
                raise ValidationError({"refresh": "Invalid or expired token."})
            token.blacklist()
        except TokenError:
            raise ValidationError({"refresh": "Invalid or expired token."})
        return Response(status=status.HTTP_205_RESET_CONTENT)


class RegisterView(generics.CreateAPIView):
    permission_classes = [AllowAny]
    serializer_class = RegisterSerializer
    throttle_classes = [RegisterThrottle]

    def perform_create(self, serializer):
        notify_new_account(serializer.save())


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user
        if not user.check_password(serializer.validated_data["old_password"]):
            raise ValidationError({"old_password": "Incorrect password."})
        user.set_password(serializer.validated_data["new_password"])
        user.save()
        revoke_refresh_tokens(user)
        return Response({"detail": "Password changed."})


class PasswordResetRequestView(APIView):
    """Put a "forgot my password" request in front of the admin.

    The person types an email. If the email is on an account, the admin sees a
    new request with that account and sets a new password. No email is sent, so
    this works without a mail server.
    """

    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetThrottle]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        user = (
            User.objects.filter(
                email__iexact=email,
                is_active=True,
                role__in=[User.Role.STUDENT, User.Role.CONSULTANT],
            )
            .order_by("id")
            .first()
        )
        if user:
            # One waiting request per person is enough. A second ask keeps the
            # old request and only updates the email that was typed.
            PasswordResetRequest.objects.get_or_create(
                user=user,
                status=PasswordResetRequest.Status.PENDING,
                defaults={"email": email},
            )
        return Response({"detail": PASSWORD_RESET_SENT})


class AdminPasswordRequestListView(generics.ListAPIView):
    """Password requests that nobody answered yet. The admin page shows this list."""

    permission_classes = [IsAdmin]
    serializer_class = AdminPasswordRequestSerializer

    def get_queryset(self):
        return PasswordResetRequest.objects.filter(
            status=PasswordResetRequest.Status.PENDING
        ).select_related("user")


class AdminPasswordRequestDetailView(APIView):
    """Set a new password for one request, or dismiss the request."""

    permission_classes = [IsAdmin]

    @staticmethod
    def _get_pending(pk):
        return get_object_or_404(
            PasswordResetRequest.objects.select_related("user"),
            pk=pk,
            status=PasswordResetRequest.Status.PENDING,
        )

    def post(self, request, pk):
        reset_request = self._get_pending(pk)
        serializer = AdminPasswordSetSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = reset_request.user
        user.set_password(serializer.validated_data["new_password"])
        user.save()
        revoke_refresh_tokens(user)
        reset_request.status = PasswordResetRequest.Status.DONE
        reset_request.handled_at = timezone.now()
        reset_request.handled_by = request.user
        reset_request.save()
        AdminActivity.record(
            request.user,
            AdminActivity.Action.PASSWORD_RESET,
            target=user.username,
            detail="Password request answered",
        )
        return Response(
            {"detail": f"New password saved for {user.username}. Tell the person the password."}
        )

    def delete(self, request, pk):
        reset_request = self._get_pending(pk)
        reset_request.status = PasswordResetRequest.Status.DISMISSED
        reset_request.handled_at = timezone.now()
        reset_request.handled_by = request.user
        reset_request.save()
        return Response(status=status.HTTP_204_NO_CONTENT)


class PasswordResetConfirmView(APIView):
    """Set a new password from the link in the reset email."""

    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetThrottle]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            pk = force_str(urlsafe_base64_decode(data["uid"]))
            user = User.objects.get(pk=pk, is_active=True)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            raise ValidationError({"token": PASSWORD_RESET_BAD_LINK})
        if not default_token_generator.check_token(user, data["token"]):
            raise ValidationError({"token": PASSWORD_RESET_BAD_LINK})
        user.set_password(data["new_password"])
        user.save()
        revoke_refresh_tokens(user)
        return Response({"detail": "Password changed. You can sign in now."})


class ConsultantListView(APIView):
    """Active consultants available for booking."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        consultants = User.objects.filter(
            role=User.Role.CONSULTANT, is_active=True
        ).order_by("display_name", "username")
        return Response(
            [
                {
                    "id": user.pk,
                    "username": user.username,
                    "display_name": user.display_name or user.username,
                    "consultation_courses": user.consultation_courses,
                    "consultation_course_labels": user.consultation_course_labels(),
                }
                for user in consultants
            ]
        )


class AdminAccountListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAdmin]
    serializer_class = AdminAccountSerializer
    queryset = User.objects.all().order_by("role", "username")

    def perform_create(self, serializer):
        user = serializer.save()
        AdminActivity.record(
            self.request.user,
            AdminActivity.Action.ACCOUNT_CREATED,
            target=user.username,
            detail=f"Role {user.role}",
        )

    def get_queryset(self):
        queryset = super().get_queryset()
        role = self.request.query_params.get("role")
        if role in User.Role.values:
            queryset = queryset.filter(role=role)
        return queryset


class AdminAccountDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAdmin]
    serializer_class = AdminAccountSerializer
    queryset = User.objects.all()

    def perform_update(self, serializer):
        instance = serializer.instance
        data = serializer.validated_data
        self._guard_self(instance, data)

        changes = []
        if "role" in data and data["role"] != instance.role:
            changes.append(f"Role {instance.role} to {data['role']}")
        if "is_active" in data and bool(data["is_active"]) != instance.is_active:
            changes.append("Account activated" if data["is_active"] else "Account deactivated")
        if data.get("password"):
            changes.append("Password reset")
        if "email" in data and data["email"] != instance.email:
            changes.append(f"Email to {data['email']}")
        if "course" in data and data["course"] != instance.course:
            changes.append(f"Course to {data['course'] or 'none'}")
        if (
            "consultation_courses" in data
            and data["consultation_courses"] != instance.consultation_courses
        ):
            codes = ", ".join(data["consultation_courses"]) or "none"
            changes.append(f"Advising courses to {codes}")

        username = instance.username
        serializer.save()
        AdminActivity.record(
            self.request.user,
            AdminActivity.Action.ACCOUNT_UPDATED,
            target=username,
            detail="; ".join(changes) or "Details updated",
        )

    def perform_destroy(self, instance):
        self._guard_self(instance, {"is_active": False})
        username = instance.username
        instance.is_active = False
        instance.save()
        AdminActivity.record(
            self.request.user,
            AdminActivity.Action.ACCOUNT_DEACTIVATED,
            target=username,
        )

    def _guard_self(self, instance, data):
        if instance.pk != self.request.user.pk:
            return
        demoted = "role" in data and data["role"] != User.Role.ADMIN
        deactivated = "is_active" in data and not data["is_active"]
        if demoted or deactivated:
            raise ValidationError("You cannot demote or deactivate yourself.")


class AdminActivityListView(generics.ListAPIView):
    """Latest admin changes. The admin page shows this list."""

    permission_classes = [IsAdmin]
    serializer_class = AdminActivitySerializer

    def get_queryset(self):
        return AdminActivity.objects.select_related("actor")[:100]
