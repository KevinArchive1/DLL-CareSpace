import datetime

from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Appointment, BookingWindow, Notification, Unavailability
from .services import expire_old_appointments, send_visit_reminders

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

    def test_decline_saves_reason_and_note_for_the_student(self):
        appt_id = self.request_appointment().data["id"]
        self.client.force_authenticate(user=self.consultant)
        reject = self.client.post(
            reverse("appointment-reject", args=[appt_id]),
            {"reason": "Time is not available", "note": "Please book Friday."},
            format="json",
        )
        self.assertEqual(reject.status_code, status.HTTP_200_OK)
        self.assertEqual(reject.data["decline_reason"], "Time is not available")
        appt = Appointment.objects.get(pk=appt_id)
        self.assertEqual(appt.decline_note, "Please book Friday.")
        alert = Notification.objects.get(
            recipient=self.student, kind=Notification.Kind.BOOKING_REJECTED
        )
        self.assertIn("Time is not available", alert.message)
        self.assertIn("Please book Friday.", alert.message)

    def test_decline_works_without_a_reason(self):
        appt_id = self.request_appointment().data["id"]
        self.client.force_authenticate(user=self.consultant)
        reject = self.client.post(reverse("appointment-reject", args=[appt_id]))
        self.assertEqual(reject.status_code, status.HTTP_200_OK)
        self.assertEqual(reject.data["decline_reason"], "")

    def test_student_cancel_saves_optional_reason_and_notifies_consultant(self):
        appt_id = self.request_appointment().data["id"]
        self.client.force_authenticate(user=self.student)
        cancel = self.client.post(
            reverse("appointment-cancel", args=[appt_id]),
            {"reason": "Class conflict"},
            format="json",
        )
        self.assertEqual(cancel.status_code, status.HTTP_200_OK)
        self.assertEqual(cancel.data["status"], Appointment.Status.CANCELLED)
        self.assertEqual(cancel.data["decline_reason"], "Class conflict")
        alert = Notification.objects.get(
            recipient=self.consultant, kind=Notification.Kind.BOOKING_CANCELLED
        )
        self.assertIn("Class conflict", alert.message)

    def test_student_cancel_works_without_a_reason(self):
        appt_id = self.request_appointment().data["id"]
        self.client.force_authenticate(user=self.student)
        cancel = self.client.post(reverse("appointment-cancel", args=[appt_id]))
        self.assertEqual(cancel.status_code, status.HTTP_200_OK)
        self.assertEqual(cancel.data["decline_reason"], "")
        alert = Notification.objects.get(
            recipient=self.consultant, kind=Notification.Kind.BOOKING_CANCELLED
        )
        self.assertNotIn("Reason", alert.message)

    def test_appointment_includes_consultant_courses(self):
        self.consultant.consultation_courses = ["BSIT", "BSA"]
        self.consultant.save(update_fields=["consultation_courses"])
        appt_id = self.request_appointment().data["id"]
        self.client.force_authenticate(user=self.student)
        listed = self.client.get(reverse("appointments"))
        self.assertEqual(listed.data[0]["consultant_courses"], ["BSIT", "BSA"])

        self.client.force_authenticate(user=self.consultant)
        confirm = self.client.post(reverse("appointment-confirm", args=[appt_id]))
        self.assertEqual(confirm.data["consultant_courses"], ["BSIT", "BSA"])

    def test_past_pending_and_confirmed_appointments_close_on_read(self):
        past_pending = Appointment.objects.create(
            student=self.student,
            consultant=self.consultant,
            visit_at=local_future_dt(days_ahead=-2, hour=9),
            status=Appointment.Status.PENDING,
        )
        past_confirmed = Appointment.objects.create(
            student=self.student,
            consultant=self.consultant,
            visit_at=local_future_dt(days_ahead=-1, hour=10),
            status=Appointment.Status.CONFIRMED,
        )
        future = self.request_appointment().data["id"]

        self.client.force_authenticate(user=self.student)
        self.client.get(reverse("appointments"))

        past_pending.refresh_from_db()
        past_confirmed.refresh_from_db()
        self.assertEqual(past_pending.status, Appointment.Status.CANCELLED)
        self.assertIn("expired", past_pending.decline_note)
        self.assertEqual(past_confirmed.status, Appointment.Status.COMPLETED)
        self.assertEqual(
            Appointment.objects.get(pk=future).status, Appointment.Status.PENDING
        )
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.consultant, kind=Notification.Kind.BOOKING_CANCELLED
            ).count(),
            1,
        )
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.consultant, kind=Notification.Kind.BOOKING_COMPLETED
            ).count(),
            1,
        )

    def test_visit_reminder_goes_once_to_both_people(self):
        soon = local_future_dt(days_ahead=0, hour=23)
        if soon <= timezone.now():
            soon = timezone.now() + timezone.timedelta(hours=2)
        appointment = Appointment.objects.create(
            student=self.student,
            consultant=self.consultant,
            visit_at=soon,
            status=Appointment.Status.CONFIRMED,
        )
        Appointment.objects.create(
            student=self.student,
            consultant=self.consultant,
            visit_at=timezone.now() + timezone.timedelta(days=3),
            status=Appointment.Status.CONFIRMED,
        )
        self.assertEqual(send_visit_reminders(), 1)
        self.assertEqual(send_visit_reminders(), 0)
        for person in (self.student, self.consultant):
            notes = Notification.objects.filter(
                recipient=person, kind=Notification.Kind.BOOKING_REMINDER
            )
            self.assertEqual(notes.count(), 1)
            self.assertEqual(notes.first().appointment_id, appointment.pk)
            self.assertIn("Reminder", notes.first().message)

    def test_visit_reminder_skips_pending_and_cancelled(self):
        soon = timezone.now() + timezone.timedelta(hours=2)
        Appointment.objects.create(
            student=self.student,
            consultant=self.consultant,
            visit_at=soon,
            status=Appointment.Status.PENDING,
        )
        self.assertEqual(send_visit_reminders(), 0)
        self.assertEqual(
            Notification.objects.filter(kind=Notification.Kind.BOOKING_REMINDER).count(),
            0,
        )

    def test_expire_old_appointments_closes_all_and_is_idempotent(self):
        Appointment.objects.create(
            student=self.student,
            consultant=self.consultant,
            visit_at=local_future_dt(days_ahead=-2, hour=9),
            status=Appointment.Status.PENDING,
        )
        Appointment.objects.create(
            student=self.student,
            consultant=self.consultant,
            visit_at=local_future_dt(days_ahead=-1, hour=10),
            status=Appointment.Status.CONFIRMED,
        )
        self.assertEqual(expire_old_appointments(), 2)
        self.assertEqual(expire_old_appointments(), 0)
        self.assertEqual(
            Appointment.objects.filter(status=Appointment.Status.CANCELLED).count(), 1
        )
        self.assertEqual(
            Appointment.objects.filter(status=Appointment.Status.COMPLETED).count(), 1
        )

    def test_decline_rejects_a_long_note(self):
        appt_id = self.request_appointment().data["id"]
        self.client.force_authenticate(user=self.consultant)
        reject = self.client.post(
            reverse("appointment-reject", args=[appt_id]),
            {"reason": "Schedule conflict", "note": "x" * 501},
            format="json",
        )
        self.assertEqual(reject.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(
            Appointment.objects.get(pk=appt_id).status, Appointment.Status.PENDING
        )

    def test_complete_confirmed_appointment(self):
        appt_id = self.request_appointment().data["id"]
        self.client.force_authenticate(user=self.consultant)
        self.client.post(reverse("appointment-confirm", args=[appt_id]))
        complete = self.client.post(reverse("appointment-complete", args=[appt_id]))
        self.assertEqual(complete.status_code, status.HTTP_200_OK)
        self.assertEqual(complete.data["status"], Appointment.Status.COMPLETED)
        note = Notification.objects.filter(
            recipient=self.student, kind=Notification.Kind.BOOKING_COMPLETED
        ).latest("created_at")
        self.assertIn("marked as completed", note.message)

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

    def test_admin_gets_request_alert_and_can_mark_all_read(self):
        self.request_appointment()
        admin_alert = Notification.objects.get(recipient=self.admin)
        self.assertEqual(admin_alert.kind, Notification.Kind.BOOKING_REQUEST)

        self.client.force_authenticate(user=self.admin)
        listed = self.client.get(reverse("notifications"))
        self.assertEqual(listed.data["unread_count"], 1)

        marked = self.client.post(reverse("notifications-read-all"))
        self.assertEqual(marked.status_code, status.HTTP_200_OK)
        self.assertEqual(marked.data["updated"], 1)
        self.assertEqual(self.client.get(reverse("notifications")).data["unread_count"], 0)

    def test_mark_all_read_only_touches_own_notifications(self):
        self.request_appointment()
        self.client.force_authenticate(user=self.student)
        marked = self.client.post(reverse("notifications-read-all"))
        self.assertEqual(marked.data["updated"], 0)
        self.assertEqual(
            Notification.objects.filter(recipient=self.consultant, is_read=False).count(), 1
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

    def test_availability_does_not_return_past_booked_times(self):
        past_dt = local_future_dt(days_ahead=-2, hour=10)
        Appointment.objects.create(
            student=self.student,
            consultant=self.consultant,
            visit_at=past_dt,
            status=Appointment.Status.CONFIRMED,
        )
        Appointment.objects.create(
            student=self.student,
            consultant=self.consultant,
            visit_at=self.visit_at,
            status=Appointment.Status.PENDING,
        )
        self.client.force_authenticate(user=self.student)
        response = self.client.get(
            reverse("availability"),
            {
                "consultant_id": self.consultant.pk,
                "from": (self.date - timezone.timedelta(days=3)).isoformat(),
                "to": (self.date + timezone.timedelta(days=10)).isoformat(),
            },
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        booked = [
            timezone.datetime.fromisoformat(value)
            for value in response.json()["booked_times"]
        ]
        self.assertEqual(booked, [self.visit_at])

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


class LunchBreakTests(APITestCase):
    """Bookings inside the office lunch break are blocked; the break end is open."""

    def setUp(self):
        self.student = User.objects.create_user(
            username="2024-011", password=PASSWORD, role=User.Role.STUDENT
        )
        self.consultant = User.objects.create_user(
            username="counselor", password=PASSWORD, role=User.Role.CONSULTANT
        )
        window = BookingWindow.load()
        window.break_start = datetime.time(12, 0)
        window.break_end = datetime.time(13, 0)
        window.save()

    def request_appointment(self, hour, minute=0):
        self.client.force_authenticate(user=self.student)
        return self.client.post(
            reverse("appointments"),
            {
                "consultant_id": self.consultant.pk,
                "visit_at": local_future_dt(hour=hour, minute=minute).isoformat(),
            },
            format="json",
        )

    def test_booking_inside_lunch_break_is_rejected(self):
        for hour, minute in ((12, 0), (12, 30)):
            with self.subTest(hour=hour, minute=minute):
                response = self.request_appointment(hour, minute)
                self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
                self.assertIn("lunch break", response.data["visit_at"])
        self.assertEqual(Appointment.objects.count(), 0)

    def test_booking_at_end_of_lunch_break_is_accepted(self):
        response = self.request_appointment(13, 0)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Appointment.objects.count(), 1)
        self.assertEqual(
            Appointment.objects.first().status, Appointment.Status.PENDING
        )
