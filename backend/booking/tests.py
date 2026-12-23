from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Appointment, Notification, Unavailability

User = get_user_model()
PASSWORD = "CareSpace123!"


def local_future_dt(days_ahead=5, hour=14, minute=0):
    day = timezone.localdate() + timezone.timedelta(days=days_ahead)
    naive = timezone.datetime.combine(day, timezone.datetime.min.time()).replace(
        hour=hour, minute=minute
    )
    return timezone.make_aware(naive, timezone.get_current_timezone())


class BookingFlowTests(APITestCase):
    def setUp(self):
        self.student = User.objects.create_user(
            username="2024-001", password=PASSWORD, role=User.Role.STUDENT
        )
        self.other_student = User.objects.create_user(
            username="2024-002", password=PASSWORD, role=User.Role.STUDENT
        )
        self.consultant = User.objects.create_user(
            username="counselor", password=PASSWORD, role=User.Role.CONSULTANT
        )
        self.admin = User.objects.create_user(
            username="admin", password=PASSWORD, role=User.Role.ADMIN
        )
        self.visit_at = local_future_dt()

    def request_appointment(self, student=None, consultant=None, visit_at=None):
        self.client.force_authenticate(user=student or self.student)
        return self.client.post(
            reverse("appointments"),
            {
                "consultant_id": (consultant or self.consultant).pk,
                "visit_at": (visit_at or self.visit_at).isoformat(),
                "topic": "Student support",
            },
            format="json",
        )

    def test_request_confirm_and_notifications(self):
        response = self.request_appointment()
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        appt = Appointment.objects.get(pk=response.data["id"])
        self.assertEqual(appt.status, Appointment.Status.PENDING)
        self.assertEqual(
            Notification.objects.get(recipient=self.consultant).kind,
            Notification.Kind.BOOKING_REQUEST,
        )

        self.client.force_authenticate(user=self.consultant)
        confirm = self.client.post(reverse("appointment-confirm", args=[appt.pk]))
        self.assertEqual(confirm.status_code, status.HTTP_200_OK)
        self.assertEqual(confirm.data["status"], Appointment.Status.CONFIRMED)
        self.assertEqual(
            Notification.objects.get(recipient=self.student).kind,
            Notification.Kind.BOOKING_CONFIRMED,
        )

    def test_reject_and_cancel_notify_other_party(self):
        appt_id = self.request_appointment().data["id"]
        self.client.force_authenticate(user=self.consultant)
        reject = self.client.post(reverse("appointment-reject", args=[appt_id]))
        self.assertEqual(reject.status_code, status.HTTP_200_OK)
        self.assertEqual(reject.data["status"], Appointment.Status.CANCELLED)
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.student, kind=Notification.Kind.BOOKING_REJECTED
            ).count(),
            1,
        )

        second = self.request_appointment(
            visit_at=self.visit_at + timezone.timedelta(hours=1)
        ).data["id"]
        self.client.force_authenticate(user=self.consultant)
        cancel = self.client.post(reverse("appointment-cancel", args=[second]))
        self.assertEqual(cancel.status_code, status.HTTP_200_OK)
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.student, kind=Notification.Kind.BOOKING_CANCELLED
            ).count(),
            1,
        )

    def test_complete_confirmed_appointment(self):
        appt_id = self.request_appointment().data["id"]
        self.client.force_authenticate(user=self.consultant)
        self.client.post(reverse("appointment-confirm", args=[appt_id]))
        complete = self.client.post(reverse("appointment-complete", args=[appt_id]))
        self.assertEqual(complete.status_code, status.HTTP_200_OK)
        self.assertEqual(complete.data["status"], Appointment.Status.COMPLETED)

    def test_duplicate_active_booking_rejected_and_cancel_frees_slot(self):
        first = self.request_appointment()
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)
        duplicate = self.request_appointment(student=self.other_student)
        self.assertEqual(duplicate.status_code, status.HTTP_400_BAD_REQUEST)
        self.client.force_authenticate(user=self.student)
        self.client.post(reverse("appointment-cancel", args=[first.data["id"]]))
        self.assertEqual(
            self.request_appointment(student=self.other_student).status_code,
            status.HTTP_201_CREATED,
        )

    def test_past_and_far_future_rejected(self):
        past = local_future_dt(days_ahead=-1)
        far = local_future_dt(days_ahead=61)
        self.assertEqual(self.request_appointment(visit_at=past).status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(self.request_appointment(visit_at=far).status_code, status.HTTP_400_BAD_REQUEST)

    def test_role_scoping_and_admin_read_only(self):
        appt_id = self.request_appointment().data["id"]
        self.client.force_authenticate(user=self.other_student)
        self.assertEqual(self.client.get(reverse("appointments")).data, [])

        self.client.force_authenticate(user=self.admin)
        self.assertEqual(len(self.client.get(reverse("appointments")).data), 1)
        self.assertEqual(
            self.request_appointment(student=self.admin).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(reverse("appointment-confirm", args=[appt_id])).status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_notifications_list_and_mark_read(self):
        self.request_appointment()
        self.client.force_authenticate(user=self.consultant)
        response = self.client.get(reverse("notifications"))
        self.assertEqual(response.data["unread_count"], 1)
        notif_id = response.data["results"][0]["id"]
        marked = self.client.patch(reverse("notification-read", args=[notif_id]))
        self.assertTrue(marked.data["is_read"])
        self.assertEqual(self.client.get(reverse("notifications")).data["unread_count"], 0)


class UnavailabilityTests(APITestCase):
    def setUp(self):
        self.student = User.objects.create_user(
            username="2024-001", password=PASSWORD, role=User.Role.STUDENT
        )
        self.consultant = User.objects.create_user(
            username="counselor", password=PASSWORD, role=User.Role.CONSULTANT
        )
        self.visit_at = local_future_dt()
        self.date = self.visit_at.date()

    def add_unavailability(self, start_time=None, end_time=None):
        self.client.force_authenticate(user=self.consultant)
        payload = {"date": self.date.isoformat()}
        if start_time:
            payload["start_time"] = start_time
            payload["end_time"] = end_time
        return self.client.post(reverse("unavailability"), payload, format="json")

    def test_full_day_block_rejects_booking(self):
        self.assertEqual(self.add_unavailability().status_code, status.HTTP_201_CREATED)
        self.client.force_authenticate(user=self.student)
        response = self.client.post(
            reverse("appointments"),
            {"consultant_id": self.consultant.pk, "visit_at": self.visit_at.isoformat()},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_timed_block_only_rejects_times_inside_range(self):
        self.assertEqual(
            self.add_unavailability("13:00", "15:00").status_code,
            status.HTTP_201_CREATED,
        )
        self.client.force_authenticate(user=self.student)
        inside = self.client.post(
            reverse("appointments"),
            {"consultant_id": self.consultant.pk, "visit_at": self.visit_at.isoformat()},
            format="json",
        )
        outside = self.client.post(
            reverse("appointments"),
            {
                "consultant_id": self.consultant.pk,
                "visit_at": local_future_dt(hour=16).isoformat(),
            },
            format="json",
        )
        self.assertEqual(inside.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(outside.status_code, status.HTTP_201_CREATED)

    def test_blocking_auto_cancels_conflicting_appointments_and_notifies(self):
        self.client.force_authenticate(user=self.student)
        created = self.client.post(
            reverse("appointments"),
            {
                "consultant_id": self.consultant.pk,
                "visit_at": self.visit_at.isoformat(),
                "topic": "Check-in",
            },
            format="json",
        )
        appt = Appointment.objects.get(pk=created.data["id"])
        self.client.post(reverse("appointment-confirm", args=[appt.pk]))

        result = self.add_unavailability("13:00", "15:00")
        self.assertEqual(result.status_code, status.HTTP_201_CREATED)
        self.assertEqual(result.data["cancelled_appointments"], 1)
        appt.refresh_from_db()
        self.assertEqual(appt.status, Appointment.Status.CANCELLED)
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.student, kind=Notification.Kind.BOOKING_CANCELLED
            ).count(),
            1,
        )

    def test_availability_view_reports_blocks_and_bookings(self):
        self.add_unavailability("13:00", "15:00")
        self.assertEqual(Unavailability.objects.count(), 1)
        self.client.force_authenticate(user=self.student)
        response = self.client.get(
            reverse("availability"),
            {"consultant_id": self.consultant.pk, "from": self.date.isoformat(), "to": self.date.isoformat()},
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["unavailable_ranges"]), 1)
        self.assertEqual(response.data["unavailable_dates"], [])

    def test_only_consultant_can_manage_own_unavailability(self):
        self.client.force_authenticate(user=self.student)
        self.assertEqual(
            self.client.get(reverse("unavailability")).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.add_unavailability()
        other = User.objects.create_user(
            username="counselor2", password=PASSWORD, role=User.Role.CONSULTANT
        )
        self.client.force_authenticate(user=other)
        self.assertEqual(self.client.get(reverse("unavailability")).data, [])
        self.assertEqual(
            self.client.delete(
                reverse("unavailability-detail", args=[Unavailability.objects.first().pk])
            ).status_code,
            status.HTTP_404_NOT_FOUND,
        )
