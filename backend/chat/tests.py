from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from booking.models import Notification
from booking.services import (
    cancel_appointment,
    complete_appointment,
    confirm_appointment,
    create_appointment,
)
from .models import Message
from .views import _typing

User = get_user_model()
PASSWORD = "CareSpace123!"


def future_dt():
    day = timezone.localdate() + timezone.timedelta(days=3)
    naive = timezone.datetime.combine(day, timezone.datetime.min.time()).replace(hour=10)
    return timezone.make_aware(naive, timezone.get_current_timezone())


class ChatTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.student = User.objects.create_user(
            username="2024-001", password=PASSWORD, role=User.Role.STUDENT
        )
        cls.other_student = User.objects.create_user(
            username="2024-002", password=PASSWORD, role=User.Role.STUDENT
        )
        cls.consultant = User.objects.create_user(
            username="counselor", password=PASSWORD, role=User.Role.CONSULTANT
        )
        cls.other_consultant = User.objects.create_user(
            username="counselor2", password=PASSWORD, role=User.Role.CONSULTANT
        )
        cls.admin = User.objects.create_user(
            username="admin", password=PASSWORD, role=User.Role.ADMIN
        )

    def setUp(self):
        _typing.clear()
        self.appointment = create_appointment(
            student=self.student,
            consultant_id=self.consultant.pk,
            visit_at=future_dt(),
            topic="Support",
        )
        self.url = reverse("chat-messages", args=[self.appointment.pk])
        self.read_url = reverse("chat-messages-read", args=[self.appointment.pk])

    def test_participants_can_chat_on_confirmed_appointment(self):
        confirm_appointment(self.appointment, self.consultant)
        self.client.force_authenticate(user=self.student)
        first = self.client.post(self.url, {"body": "Hello, I have a question."}, format="json")
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)
        self.client.force_authenticate(user=self.consultant)
        second = self.client.post(self.url, {"body": "Sure, tell me more."}, format="json")
        self.assertEqual(second.status_code, status.HTTP_201_CREATED)

        messages = self.client.get(self.url).data["results"]
        self.assertEqual([m["body"] for m in messages], ["Hello, I have a question.", "Sure, tell me more."])
        self.assertEqual(messages[0]["sender"], self.student.pk)
        self.assertEqual(messages[1]["sender"], self.consultant.pk)

    def test_non_participants_and_admin_cannot_access_chat(self):
        confirm_appointment(self.appointment, self.consultant)
        for outsider in (self.other_student, self.other_consultant, self.admin):
            self.client.force_authenticate(user=outsider)
            self.assertEqual(self.client.get(self.url).status_code, status.HTTP_403_FORBIDDEN)
            self.assertEqual(
                self.client.post(self.url, {"body": "Intrusion"}, format="json").status_code,
                status.HTTP_403_FORBIDDEN,
            )
            self.assertEqual(self.client.post(self.read_url).status_code, status.HTTP_403_FORBIDDEN)

    def test_pending_chat_is_read_only_until_confirmed(self):
        self.client.force_authenticate(user=self.student)
        self.assertEqual(self.client.get(self.url).data["results"], [])
        self.assertEqual(
            self.client.post(self.url, {"body": "Too early"}, format="json").status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        confirm_appointment(self.appointment, self.consultant)
        self.assertEqual(
            self.client.post(self.url, {"body": "Now it works"}, format="json").status_code,
            status.HTTP_201_CREATED,
        )

    def test_completed_and_cancelled_chats_remain_readable_but_read_only(self):
        confirm_appointment(self.appointment, self.consultant)
        Message.objects.create(appointment=self.appointment, sender=self.student, body="Existing message")
        complete_appointment(self.appointment, self.consultant)

        self.client.force_authenticate(user=self.student)
        self.assertEqual(len(self.client.get(self.url).data["results"]), 1)
        self.assertEqual(
            self.client.post(self.url, {"body": "After completion"}, format="json").status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        other = create_appointment(
            student=self.student,
            consultant_id=self.consultant.pk,
            visit_at=future_dt() + timezone.timedelta(hours=1),
        )
        Message.objects.create(appointment=other, sender=self.student, body="Will be cancelled")
        cancel_appointment(other, self.consultant)
        url = reverse("chat-messages", args=[other.pk])
        self.assertEqual(len(self.client.get(url).data["results"]), 1)
        self.assertEqual(
            self.client.post(url, {"body": "After cancel"}, format="json").status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_mark_read_only_updates_other_participants_messages(self):
        confirm_appointment(self.appointment, self.consultant)
        Message.objects.create(appointment=self.appointment, sender=self.student, body="From student")
        from_consultant = Message.objects.create(
            appointment=self.appointment, sender=self.consultant, body="From consultant"
        )
        self.client.force_authenticate(user=self.student)
        response = self.client.post(self.read_url)
        self.assertEqual(response.data["updated"], 1)
        self.assertIsNotNone(
            Message.objects.get(pk=from_consultant.pk).read_at
        )
        self.assertEqual(
            Message.objects.filter(appointment=self.appointment, read_at__isnull=True).count(),
            1,
        )

    def test_new_message_notifies_other_participant_until_read(self):
        confirm_appointment(self.appointment, self.consultant)
        def alerts():
            return Notification.objects.filter(
                recipient=self.consultant, kind=Notification.Kind.NEW_MESSAGE
            )

        self.client.force_authenticate(user=self.student)
        self.client.post(self.url, {"body": "First question"}, format="json")
        self.client.post(self.url, {"body": "Second question"}, format="json")
        self.assertEqual(alerts().count(), 1)
        self.assertIn("First question", alerts().first().message)
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.student, kind=Notification.Kind.NEW_MESSAGE
            ).count(),
            0,
        )

        first_alert = alerts().first()
        first_alert.is_read = True
        first_alert.save(update_fields=["is_read"])
        self.client.post(self.url, {"body": "Third question"}, format="json")
        self.assertEqual(alerts().count(), 2)

        self.client.force_authenticate(user=self.consultant)
        self.client.post(self.url, {"body": "Reply"}, format="json")
        reply_alert = Notification.objects.get(
            recipient=self.student, kind=Notification.Kind.NEW_MESSAGE
        )
        self.assertIn("Reply", reply_alert.message)
        self.assertEqual(reply_alert.appointment_id, self.appointment.pk)

    def test_empty_and_oversized_messages_rejected(self):
        confirm_appointment(self.appointment, self.consultant)
        self.client.force_authenticate(user=self.student)
        self.assertEqual(
            self.client.post(self.url, {"body": "   "}, format="json").status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.post(self.url, {"body": "x" * 2001}, format="json").status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_unauthenticated_chat_rejected(self):
        self.assertEqual(self.client.get(self.url).status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=None)
        self.assertEqual(
            self.client.get(reverse("chat-unread")).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_typing_flag_is_shown_to_the_partner_until_a_message_is_sent(self):
        confirm_appointment(self.appointment, self.consultant)
        typing_url = reverse("chat-typing", args=[self.appointment.pk])

        self.client.force_authenticate(user=self.student)
        self.assertEqual(self.client.post(typing_url).data, {"typing": True})
        self.assertFalse(self.client.get(self.url).data["partner_typing"])

        self.client.force_authenticate(user=self.consultant)
        self.assertTrue(self.client.get(self.url).data["partner_typing"])

        self.client.force_authenticate(user=self.student)
        self.client.post(self.url, {"body": "Done typing"}, format="json")
        self.client.force_authenticate(user=self.consultant)
        self.assertFalse(self.client.get(self.url).data["partner_typing"])

    def test_typing_is_ignored_before_confirmation_and_for_outsiders(self):
        typing_url = reverse("chat-typing", args=[self.appointment.pk])
        self.client.force_authenticate(user=self.student)
        self.assertEqual(self.client.post(typing_url).data, {"typing": False})

        confirm_appointment(self.appointment, self.consultant)
        self.client.force_authenticate(user=self.other_student)
        self.assertEqual(self.client.post(typing_url).status_code, status.HTTP_403_FORBIDDEN)

    def test_unread_messages_are_counted_per_appointment_and_cleared_when_read(self):
        confirm_appointment(self.appointment, self.consultant)
        unread_url = reverse("chat-unread")

        self.client.force_authenticate(user=self.student)
        self.client.post(self.url, {"body": "First"}, format="json")
        self.client.post(self.url, {"body": "Second"}, format="json")

        response = self.client.get(unread_url).data
        self.assertEqual(response["count"], 0)

        self.client.force_authenticate(user=self.consultant)
        response = self.client.get(unread_url).data
        self.assertEqual(response["count"], 2)
        self.assertEqual(response["by_appointment"], {str(self.appointment.pk): 2})

        self.client.post(self.read_url)
        self.assertEqual(self.client.get(unread_url).data["count"], 0)

        self.client.force_authenticate(user=self.other_student)
        self.assertEqual(self.client.get(unread_url).data["count"], 0)
