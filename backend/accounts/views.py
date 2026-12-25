from django.contrib.auth import get_user_model
from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .permissions import IsAdmin
from .serializers import (
    AdminAccountSerializer,
    ChangePasswordSerializer,
    RegisterSerializer,
    UserSerializer,
)

User = get_user_model()


class LoginView(TokenObtainPairView):
    permission_classes = [AllowAny]


class RefreshView(TokenRefreshView):
    permission_classes = [AllowAny]


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh = request.data.get("refresh")
        if not refresh:
            raise ValidationError({"refresh": "This field is required."})
        try:
            token = RefreshToken(refresh)
            token.blacklist()
        except TokenError:
            raise ValidationError({"refresh": "Invalid or expired token."})
        return Response(status=status.HTTP_205_RESET_CONTENT)


class RegisterView(generics.CreateAPIView):
    permission_classes = [AllowAny]
    serializer_class = RegisterSerializer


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
        # Revoke outstanding refresh tokens so other sessions must sign in again.
        from rest_framework_simplejwt.token_blacklist.models import OutstandingToken

        for outstanding in OutstandingToken.objects.filter(user=user):
            RefreshToken(outstanding.token).blacklist()
        return Response({"detail": "Password changed."})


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
                }
                for user in consultants
            ]
        )


class AdminAccountListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAdmin]
    serializer_class = AdminAccountSerializer
    queryset = User.objects.all().order_by("role", "username")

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
        self._guard_self(instance, serializer.validated_data)
        serializer.save()

    def perform_destroy(self, instance):
        self._guard_self(instance, {"is_active": False})
        instance.is_active = False
        instance.save()

    def _guard_self(self, instance, data):
        if instance.pk != self.request.user.pk:
            return
        demoted = "role" in data and data["role"] != User.Role.ADMIN
        deactivated = "is_active" in data and not data["is_active"]
        if demoted or deactivated:
            raise ValidationError("You cannot demote or deactivate yourself.")
