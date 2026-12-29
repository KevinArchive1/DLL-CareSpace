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
        return Response(MessageSerializer(messages, many=True).data)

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
        notify_new_message(appointment, request.user, message.body)
        return Response(MessageSerializer(message).data, status=201)


class MarkMessagesReadView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, appointment_id):
        appointment = participant_appointment(request.user, appointment_id)
        updated = Message.objects.filter(
            appointment=appointment,
            read_at__isnull=True,
        ).exclude(sender=request.user).update(read_at=timezone.now())
        return Response({"updated": updated})
