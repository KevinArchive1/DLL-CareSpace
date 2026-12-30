import datetime

from django.conf import settings
from django.db import models
from django.db.models import Q


class BookingWindow(models.Model):
    """Office hours used for appointment slots. One shared row (pk=1)."""

    open_time = models.TimeField(default=datetime.time(7, 0))
    close_time = models.TimeField(default=datetime.time(17, 0))
    break_start = models.TimeField(null=True, blank=True)
    break_end = models.TimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(open_time__lt=models.F("close_time")),
                name="booking_window_open_before_close",
            ),
            models.CheckConstraint(
                condition=(
                    (Q(break_start__isnull=True) & Q(break_end__isnull=True))
                    | (Q(break_start__isnull=False) & Q(break_end__isnull=False))
                ),
                name="booking_window_break_both_or_neither",
            ),
        ]

    @classmethod
    def load(cls):
        window, _ = cls.objects.get_or_create(pk=1)
        return window

    def __str__(self):
        return f"{self.open_time} - {self.close_time}"


class Unavailability(models.Model):
    """A day or time range a consultant has marked as unavailable."""

    consultant = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="unavailabilities",
    )
    date = models.DateField(db_index=True)
    start_time = models.TimeField(null=True, blank=True)
    end_time = models.TimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["date", "start_time"]
        constraints = [
            models.CheckConstraint(
                condition=(
                    (Q(start_time__isnull=True) & Q(end_time__isnull=True))
                    | (Q(start_time__isnull=False) & Q(end_time__isnull=False))
                ),
                name="unavailability_times_both_or_neither",
            ),
        ]

    @property
    def is_full_day(self):
        return self.start_time is None and self.end_time is None

    def __str__(self):
        if self.is_full_day:
            return f"{self.consultant}: {self.date} (full day)"
        return f"{self.consultant}: {self.date} {self.start_time}-{self.end_time}"


class Appointment(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        CONFIRMED = "confirmed", "Confirmed"
        CANCELLED = "cancelled", "Cancelled"
        COMPLETED = "completed", "Completed"

    ACTIVE_STATUSES = (Status.PENDING, Status.CONFIRMED)

    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="student_appointments",
    )
    consultant = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="consultant_appointments",
    )
    visit_at = models.DateTimeField(db_index=True)
    topic = models.CharField(max_length=255, blank=True)
    decline_reason = models.CharField(max_length=120, blank=True)
    decline_note = models.TextField(blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["visit_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["consultant", "visit_at"],
                condition=Q(status__in=["pending", "confirmed"]),
                name="unique_active_appointment_per_consultant_time",
            ),
        ]

    def __str__(self):
        return f"{self.student} -> {self.consultant} at {self.visit_at} ({self.status})"


class Notification(models.Model):
    class Kind(models.TextChoices):
        BOOKING_REQUEST = "booking_request", "Booking request"
        BOOKING_CONFIRMED = "booking_confirmed", "Booking confirmed"
        BOOKING_REJECTED = "booking_rejected", "Booking rejected"
        BOOKING_CANCELLED = "booking_cancelled", "Booking cancelled"
        BOOKING_COMPLETED = "booking_completed", "Booking completed"
        BOOKING_REMINDER = "booking_reminder", "Visit reminder"
        NEW_MESSAGE = "new_message", "New message"
        ACCOUNT_CREATED = "account_created", "New account"

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    appointment = models.ForeignKey(
        Appointment,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="notifications",
    )
    kind = models.CharField(max_length=30, choices=Kind.choices)
    message = models.TextField(blank=True)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.recipient}: {self.kind}"
