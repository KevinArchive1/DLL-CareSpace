from django.contrib.auth import get_user_model
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import AdminActivity
from accounts.permissions import IsAdmin, IsConsultant, IsStudent

from .models import Appointment, BookingWindow, Notification, Unavailability
from .serializers import (
    AppointmentCreateSerializer,
    AppointmentSerializer,
    BookingWindowSerializer,
    CancelSerializer,
    DeclineSerializer,
    NotificationSerializer,
    UnavailabilitySerializer,
)
from .services import (
    cancel_appointment,
    complete_appointment,
    confirm_appointment,
    create_unavailability,
    expire_for,
    reject_appointment,
    send_visit_reminders,
)

User = get_user_model()


def scoped_appointments(user):
    if user.role == User.Role.STUDENT:
        return Appointment.objects.filter(student=user).select_related("student", "consultant")
    if user.role == User.Role.CONSULTANT:
        return Appointment.objects.filter(consultant=user).select_related("student", "consultant")
    return Appointment.objects.all().select_related("student", "consultant")


class AppointmentListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsStudent()]
        return super().get_permissions()

    def get(self, request):
        expire_for(request.user)
        send_visit_reminders(for_user=request.user)
        qs = scoped_appointments(request.user)
        if status_filter := request.query_params.get("status"):
            if status_filter not in Appointment.Status.values:
                raise ValidationError({"status": "Invalid status."})
            qs = qs.filter(status=status_filter)
        return Response(AppointmentSerializer(qs, many=True).data)

    def post(self, request):
        serializer = AppointmentCreateSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        appointment = serializer.save()
        return Response(
            AppointmentSerializer(appointment).data, status=status.HTTP_201_CREATED
        )


class AppointmentActionView(APIView):
    permission_classes = [IsAuthenticated]
    action = None

    def post(self, request, pk):
        appointment = get_object_or_404(Appointment, pk=pk)
        handlers = {
            "confirm": confirm_appointment,
            "reject": reject_appointment,
            "cancel": cancel_appointment,
            "complete": complete_appointment,
        }
        if self.action == "reject":
            payload = DeclineSerializer(data=request.data)
            payload.is_valid(raise_exception=True)
            appointment = reject_appointment(
                appointment, request.user, **payload.validated_data
            )
        elif self.action == "cancel":
            payload = CancelSerializer(data=request.data)
            payload.is_valid(raise_exception=True)
            appointment = cancel_appointment(
                appointment, request.user, reason=payload.validated_data["reason"]
            )
        else:
            appointment = handlers[self.action](appointment, request.user)
        return Response(AppointmentSerializer(appointment).data)


class AvailabilityView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        consultant_id = request.query_params.get("consultant_id")
        if not consultant_id and request.user.role == User.Role.CONSULTANT:
            consultant_id = request.user.pk
        if not consultant_id:
            raise ValidationError({"consultant_id": "This field is required."})
        consultant = User.objects.filter(pk=consultant_id, role=User.Role.CONSULTANT).first()
        if consultant is None:
            raise ValidationError({"consultant_id": "Consultant not found."})

        today = timezone.localdate()
        date_from = _parse_date(request.query_params.get("from"), "from", today)
        date_to = _parse_date(
            request.query_params.get("to"), "to", today + timezone.timedelta(days=60)
        )
        if date_to < date_from or (date_to - date_from).days > 90:
            raise ValidationError({"to": "Provide a valid date range of up to 90 days."})

        blocks = Unavailability.objects.filter(
            consultant=consultant, date__range=(date_from, date_to)
        )
        # Only future bookings are shown. Past visit times belong to history and
        # are not useful for choosing a new slot.
        appointments = Appointment.objects.filter(
            consultant=consultant,
            status__in=Appointment.ACTIVE_STATUSES,
            visit_at__date__range=(date_from, date_to),
            visit_at__gte=timezone.now(),
        )
        return Response(
            {
                "consultant_id": consultant.pk,
                "from": date_from,
                "to": date_to,
                "unavailable_dates": [
                    block.date for block in blocks if block.is_full_day
                ],
                "unavailable_ranges": UnavailabilitySerializer(
                    [block for block in blocks if not block.is_full_day], many=True
                ).data,
                "booked_times": [appt.visit_at for appt in appointments],
            }
        )


class BookingWindowView(APIView):
    """Office hours for appointment slots. Admins can change them."""

    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        if self.request.method in ("PUT", "PATCH"):
            return [IsAdmin()]
        return super().get_permissions()

    def get(self, request):
        return Response(BookingWindowSerializer(BookingWindow.load()).data)

    def put(self, request):
        window = BookingWindow.load()
        serializer = BookingWindowSerializer(window, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        AdminActivity.record(
            request.user,
            AdminActivity.Action.OFFICE_HOURS_UPDATED,
            target="Office hours",
            detail=f"{serializer.data['open_time']} to {serializer.data['close_time']}",
        )
        return Response(serializer.data)


class UnavailabilityListCreateView(APIView):
    permission_classes = [IsConsultant]

    def get(self, request):
        qs = Unavailability.objects.filter(consultant=request.user)
        if date_from := request.query_params.get("from"):
            qs = qs.filter(date__gte=_parse_date(date_from, "from"))
        if date_to := request.query_params.get("to"):
            qs = qs.filter(date__lte=_parse_date(date_to, "to"))
        return Response(UnavailabilitySerializer(qs, many=True).data)

    def post(self, request):
        serializer = UnavailabilitySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        _, cancelled = create_unavailability(
            consultant=request.user,
            date=serializer.validated_data["date"],
            start_time=serializer.validated_data.get("start_time"),
            end_time=serializer.validated_data.get("end_time"),
        )
        return Response(
            {
                "unavailability": serializer.data,
                "cancelled_appointments": cancelled,
            },
            status=status.HTTP_201_CREATED,
        )


class UnavailabilityDetailView(APIView):
    permission_classes = [IsConsultant]

    def delete(self, request, pk):
        block = get_object_or_404(Unavailability, pk=pk, consultant=request.user)
        block.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class NotificationListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Notification.objects.filter(recipient=request.user)[:50]
        unread_count = Notification.objects.filter(
            recipient=request.user, is_read=False
        ).count()
        return Response(
            {
                "results": NotificationSerializer(qs, many=True).data,
                "unread_count": unread_count,
            }
        )


class NotificationReadView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        notification = get_object_or_404(Notification, pk=pk, recipient=request.user)
        notification.is_read = True
        notification.save(update_fields=["is_read"])
        return Response(NotificationSerializer(notification).data)


class NotificationReadAllView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        updated = Notification.objects.filter(
            recipient=request.user, is_read=False
        ).update(is_read=True)
        return Response({"updated": updated})


def _parse_date(value, field_name, default=None):
    if not value:
        if default is not None:
            return default
        raise ValidationError({field_name: "This field is required."})
    try:
        return timezone.datetime.strptime(value, "%Y-%m-%d").date()
    except ValueError:
        raise ValidationError({field_name: "Use YYYY-MM-DD format."})
