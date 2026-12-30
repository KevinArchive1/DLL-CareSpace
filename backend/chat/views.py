import time

from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from booking.models import Appointment
from booking.services import notify_new_message

from .models import Message
from .serializers import MessageCreateSerializer, MessageSerializer

# Typing state lives in memory: it is short-lived and not worth a database row.
# This works because one server process handles all requests (dev server and
# the single-process waitress setup in the docs).
TYPING_TTL_SECONDS = 5
_typing = {}


def _mark_typing(appointment_id, user_id):
    now = time.monotonic()
    if len(_typing) > 500:
        for key, stamp in list(_typing.items()):
            if now - stamp > TYPING_TTL_SECONDS:
                _typing.pop(key, None)
    _typing[(appointment_id, user_id)] = now


def _clear_typing(appointment_id, user_id):
    _typing.pop((appointment_id, user_id), None)


def _is_typing(appointment_id, user_id):
    stamp = _typing.get((appointment_id, user_id))
    return stamp is not None and (time.monotonic() - stamp) <= TYPING_TTL_SECONDS


def participant_appointment(user, appointment_id):
    """Return the appointment only if the user is its student or consultant."""
    appointment = get_object_or_404(
        Appointment.objects.select_related("student", "consultant"),
        pk=appointment_id,
    )
    if user.pk not in (appointment.student_id, appointment.consultant_id):
        raise PermissionDenied("You are not a participant in this chat.")
    return appointment


class MessageListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, appointment_id):
        appointment = participant_appointment(request.user, appointment_id)
        messages = Message.objects.filter(appointment=appointment).select_related("sender")
        partner_id = (
            appointment.consultant_id
            if request.user.pk == appointment.student_id
            else appointment.student_id
        )
        partner_typing = (
            appointment.status == Appointment.Status.CONFIRMED
            and _is_typing(appointment.pk, partner_id)
        )
        return Response(
            {
                "results": MessageSerializer(messages, many=True).data,
                "partner_typing": partner_typing,
            }
        )

    def post(self, request, appointment_id):
        appointment = participant_appointment(request.user, appointment_id)
        if appointment.status == Appointment.Status.PENDING:
            raise ValidationError("Chat opens once the consultant confirms the appointment.")
        if appointment.status != Appointment.Status.CONFIRMED:
            raise ValidationError("This chat is read-only.")
        serializer = MessageCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        message = Message.objects.create(
            appointment=appointment,
            sender=request.user,
            body=serializer.validated_data["body"],
        )
        _clear_typing(appointment.pk, request.user.pk)
        notify_new_message(appointment, request.user, message.body)
        return Response(MessageSerializer(message).data, status=201)


class TypingView(APIView):
    """The caller says "I am typing in this chat". The flag fades after a few seconds."""

    permission_classes = [IsAuthenticated]

    def post(self, request, appointment_id):
        appointment = participant_appointment(request.user, appointment_id)
        if appointment.status != Appointment.Status.CONFIRMED:
            return Response({"typing": False})
        _mark_typing(appointment.pk, request.user.pk)
        return Response({"typing": True})


class MarkMessagesReadView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, appointment_id):
        appointment = participant_appointment(request.user, appointment_id)
        updated = Message.objects.filter(
            appointment=appointment,
            read_at__isnull=True,
        ).exclude(sender=request.user).update(read_at=timezone.now())
        return Response({"updated": updated})


class UnreadMessagesView(APIView):
    """Unread chat messages for the signed-in user, grouped by appointment."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        appointments = Appointment.objects.filter(
            Q(student=request.user) | Q(consultant=request.user)
        )
        rows = (
            Message.objects.filter(
                appointment__in=appointments,
                read_at__isnull=True,
            )
            .exclude(sender=request.user)
            .values("appointment_id")
            .annotate(total=Count("id"))
        )
        by_appointment = {str(row["appointment_id"]): row["total"] for row in rows}
        return Response(
            {
                "count": sum(by_appointment.values()),
                "by_appointment": by_appointment,
            }
        )
