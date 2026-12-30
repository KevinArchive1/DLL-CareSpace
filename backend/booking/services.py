"""Booking rules and state transitions."""
from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from .models import Appointment, BookingWindow, Notification, Unavailability

User = get_user_model()


def notify(recipient, kind, appointment=None, message=""):
    return Notification.objects.create(
        recipient=recipient,
        appointment=appointment,
        kind=kind,
        message=message,
    )


def _local_dt(value):
    return timezone.localtime(value, timezone.get_current_timezone())


def _falls_in_unavailability(local_dt, unavailability):
    if unavailability.date != local_dt.date():
        return False
    if unavailability.is_full_day:
        return True
    local_time = local_dt.time().replace(microsecond=0)
    return unavailability.start_time <= local_time < unavailability.end_time


def clock_label(value):
    """Return a time as 12-hour text, for example 1:30 PM."""
    hour12 = value.hour % 12 or 12
    suffix = "AM" if value.hour < 12 else "PM"
    return f"{hour12}:{value.minute:02d} {suffix}"


def validate_visit_at(consultant, visit_at):
    if consultant.role != User.Role.CONSULTANT or not consultant.is_active:
        raise ValidationError({"consultant_id": "Select an active consultant."})
    if visit_at <= timezone.now():
        raise ValidationError({"visit_at": "Choose a time in the future."})
    window_days = getattr(settings, "BOOKING_WINDOW_DAYS", 60)
    if visit_at > timezone.now() + timezone.timedelta(days=window_days):
        raise ValidationError(
            {"visit_at": f"Bookings can only be made up to {window_days} days ahead."}
        )
    local_dt = _local_dt(visit_at)
    window = BookingWindow.load()
    local_time = local_dt.time().replace(microsecond=0)
    if not (window.open_time <= local_time <= window.close_time):
        raise ValidationError(
            {
                "visit_at": (
                    f"Choose a time from {clock_label(window.open_time)} "
                    f"to {clock_label(window.close_time)}."
                )
            }
        )
    if (
        window.break_start is not None
        and window.break_end is not None
        and window.break_start <= local_time < window.break_end
    ):
        raise ValidationError(
            {
                "visit_at": (
                    "The office is on a lunch break from "
                    f"{clock_label(window.break_start)} to {clock_label(window.break_end)}."
                )
            }
        )
    if Unavailability.objects.filter(consultant=consultant, date=local_dt.date()).filter(
        unavailability_time_overlap_q(local_dt.time())
    ).exists():
        raise ValidationError({"visit_at": "The consultant is unavailable at that time."})
    if Appointment.objects.filter(
        consultant=consultant,
        visit_at=visit_at,
        status__in=Appointment.ACTIVE_STATUSES,
    ).exists():
        raise ValidationError({"visit_at": "That time has already been booked."})


def unavailability_time_overlap_q(local_time):
    """Build the unavailability overlap condition for a local time."""
    from django.db.models import Q

    t = local_time.replace(microsecond=0)
    return Q(start_time__isnull=True) | (Q(start_time__lte=t) & Q(end_time__gt=t))


@transaction.atomic
def create_appointment(student, consultant_id, visit_at, topic=""):
    consultant = User.objects.select_for_update().filter(pk=consultant_id).first()
    if consultant is None:
        raise ValidationError({"consultant_id": "Consultant not found."})
    validate_visit_at(consultant, visit_at)
    appointment = Appointment.objects.create(
        student=student,
        consultant=consultant,
        visit_at=visit_at,
        topic=topic.strip(),
        status=Appointment.Status.PENDING,
    )
    when = _local_dt(visit_at).strftime("%b %d, %Y %I:%M %p")
    notify(
        consultant,
        Notification.Kind.BOOKING_REQUEST,
        appointment,
        f"New appointment request from {student} for {when}.",
    )
    for admin in User.objects.filter(role=User.Role.ADMIN, is_active=True):
        notify(
            admin,
            Notification.Kind.BOOKING_REQUEST,
            appointment,
            f"New appointment request from {student} for {when}.",
        )
    return appointment


def notify_new_message(appointment, sender, body):
    """Tell the other chat participant about a new message.

    Only one unread message alert is kept per appointment, so a fast back and
    forth does not flood the inbox.
    """
    recipient = (
        appointment.student
        if sender.pk == appointment.consultant_id
        else appointment.consultant
    )
    if Notification.objects.filter(
        recipient=recipient,
        appointment=appointment,
        kind=Notification.Kind.NEW_MESSAGE,
        is_read=False,
    ).exists():
        return None
    preview = body if len(body) <= 80 else f"{body[:77]}..."
    name = sender.display_name or sender.username
    return notify(
        recipient,
        Notification.Kind.NEW_MESSAGE,
        appointment,
        f"New message from {name}: {preview}",
    )


def notify_new_account(user):
    """Tell the active admins that a new student account was created."""
    name = user.display_name or user.username
    message = f"New student account: {name} ({user.username})."
    for admin in User.objects.filter(role=User.Role.ADMIN, is_active=True):
        notify(admin, Notification.Kind.ACCOUNT_CREATED, None, message)


def _require_actor(appointment, user, roles, owner_field):
    if user.role not in roles:
        raise PermissionDenied("You do not have permission to perform this action.")
    if getattr(appointment, owner_field) != user:
        raise PermissionDenied("This appointment does not belong to you.")


@transaction.atomic
def confirm_appointment(appointment, actor):
    _require_actor(appointment, actor, (User.Role.CONSULTANT,), "consultant")
    if appointment.status != Appointment.Status.PENDING:
        raise ValidationError("Only pending requests can be confirmed.")
    appointment.status = Appointment.Status.CONFIRMED
    appointment.save(update_fields=["status", "updated_at"])
    notify(
        appointment.student,
        Notification.Kind.BOOKING_CONFIRMED,
        appointment,
        "Your appointment request was confirmed by the consultant.",
    )
    return appointment


@transaction.atomic
def reject_appointment(appointment, actor, reason="", note=""):
    """Decline a pending request and tell the student why."""
    _require_actor(appointment, actor, (User.Role.CONSULTANT,), "consultant")
    if appointment.status != Appointment.Status.PENDING:
        raise ValidationError("Only pending requests can be rejected.")
    reason = (reason or "").strip()
    note = (note or "").strip()
    appointment.status = Appointment.Status.CANCELLED
    appointment.decline_reason = reason[:120]
    appointment.decline_note = note[:500]
    appointment.save(
        update_fields=["status", "decline_reason", "decline_note", "updated_at"]
    )
    parts = ["Your appointment request was declined by the consultant."]
    if reason:
        parts.append(f"Reason: {reason}.")
    if note:
        parts.append(f"Message from the consultant: {note}")
    notify(
        appointment.student,
        Notification.Kind.BOOKING_REJECTED,
        appointment,
        " ".join(parts),
    )
    return appointment


@transaction.atomic
def cancel_appointment(appointment, actor, reason=""):
    """Cancel a pending or confirmed appointment. The other person gets a notice."""
    if actor.role == User.Role.STUDENT and appointment.student == actor:
        recipient = appointment.consultant
        by_student = True
    elif actor.role == User.Role.CONSULTANT and appointment.consultant == actor:
        recipient = appointment.student
        by_student = False
    else:
        raise PermissionDenied("This appointment does not belong to you.")
    if appointment.status not in Appointment.ACTIVE_STATUSES:
        raise ValidationError("Only pending or confirmed appointments can be cancelled.")
    reason = (reason or "").strip()[:200]
    appointment.status = Appointment.Status.CANCELLED
    appointment.decline_reason = reason
    appointment.decline_note = ""
    appointment.save(
        update_fields=["status", "decline_reason", "decline_note", "updated_at"]
    )
    if by_student:
        text = "Your student cancelled the appointment."
        if reason:
            text += f" Reason from the student: {reason}"
    else:
        text = "Your consultant cancelled the appointment."
    notify(
        recipient,
        Notification.Kind.BOOKING_CANCELLED,
        appointment,
        text,
    )
    return appointment


@transaction.atomic
def expire_old_appointments(now=None):
    """Close active appointments whose visit time has passed.

    A past pending request is cancelled. A past confirmed visit is marked
    completed. Both people get a notification. Returns the number closed.
    """
    now = now or timezone.now()
    past = Appointment.objects.filter(
        visit_at__lt=now, status__in=Appointment.ACTIVE_STATUSES
    ).select_related("student", "consultant")
    closed = 0
    for appointment in past:
        when = _local_dt(appointment.visit_at).strftime("%b %d, %Y %I:%M %p")
        if appointment.status == Appointment.Status.PENDING:
            appointment.status = Appointment.Status.CANCELLED
            appointment.decline_note = "This request expired because the visit time passed."
            text = f"Your appointment request for {when} expired. Ask for a new visit if you still need one."
            kind = Notification.Kind.BOOKING_CANCELLED
        else:
            appointment.status = Appointment.Status.COMPLETED
            text = f"Your visit on {when} was marked as completed."
            kind = Notification.Kind.BOOKING_COMPLETED
        appointment.save(
            update_fields=["status", "decline_note", "updated_at"]
        )
        for person in (appointment.student, appointment.consultant):
            notify(person, kind, appointment, text)
        closed += 1
    return closed


def send_visit_reminders(now=None, for_user=None):
    """Warn both people about a confirmed visit that starts within a day.

    Each appointment gets one reminder. A second call does not make a second one.
    With for_user, only appointments that involve that user are checked, so a
    page load never makes a reminder for an unrelated appointment.
    Returns the number of reminders sent.
    """
    now = now or timezone.now()
    horizon = now + timezone.timedelta(days=1)
    upcoming = Appointment.objects.filter(
        status=Appointment.Status.CONFIRMED,
        visit_at__gt=now,
        visit_at__lte=horizon,
    )
    if for_user is not None:
        upcoming = upcoming.filter(Q(student=for_user) | Q(consultant=for_user))
    upcoming = upcoming.select_related("student", "consultant")
    sent = 0
    for appointment in upcoming:
        already = Notification.objects.filter(
            appointment=appointment, kind=Notification.Kind.BOOKING_REMINDER
        ).exists()
        if already:
            continue
        when = _local_dt(appointment.visit_at).strftime("%b %d, %Y %I:%M %p")
        for person in (appointment.student, appointment.consultant):
            notify(
                person,
                Notification.Kind.BOOKING_REMINDER,
                appointment,
                f"Reminder: your appointment is on {when}.",
            )
        sent += 1
    return sent


def expire_for(user):
    """Close only the past appointments that this user takes part in."""
    now = timezone.now()
    past = Appointment.objects.filter(
        Q(student=user) | Q(consultant=user),
        visit_at__lt=now,
        status__in=Appointment.ACTIVE_STATUSES,
    ).select_related("student", "consultant")
    closed = 0
    for appointment in past:
        when = _local_dt(appointment.visit_at).strftime("%b %d, %Y %I:%M %p")
        if appointment.status == Appointment.Status.PENDING:
            appointment.status = Appointment.Status.CANCELLED
            appointment.decline_note = "This request expired because the visit time passed."
            text = f"Your appointment request for {when} expired. Ask for a new visit if you still need one."
            kind = Notification.Kind.BOOKING_CANCELLED
        else:
            appointment.status = Appointment.Status.COMPLETED
            text = f"Your visit on {when} was marked as completed."
            kind = Notification.Kind.BOOKING_COMPLETED
        appointment.save(update_fields=["status", "decline_note", "updated_at"])
        for person in (appointment.student, appointment.consultant):
            notify(person, kind, appointment, text)
        closed += 1
    return closed


@transaction.atomic
def complete_appointment(appointment, actor):
    """Mark a confirmed visit as done and tell the student."""
    _require_actor(appointment, actor, (User.Role.CONSULTANT,), "consultant")
    if appointment.status != Appointment.Status.CONFIRMED:
        raise ValidationError("Only confirmed appointments can be completed.")
    appointment.status = Appointment.Status.COMPLETED
    appointment.save(update_fields=["status", "updated_at"])
    when = _local_dt(appointment.visit_at).strftime("%b %d, %Y %I:%M %p")
    notify(
        appointment.student,
        Notification.Kind.BOOKING_COMPLETED,
        appointment,
        f"Your visit on {when} was marked as completed by the consultant.",
    )
    return appointment


def validate_unavailability_fields(date, start_time, end_time, today=None):
    today = today or timezone.localdate()
    if date < today:
        raise ValidationError({"date": "Unavailability cannot be set in the past."})
    if (start_time is None) != (end_time is None):
        raise ValidationError({"start_time": "Provide both start and end times, or neither."})
    if start_time is not None and end_time is not None and start_time >= end_time:
        raise ValidationError({"end_time": "End time must be after start time."})


@transaction.atomic
def create_unavailability(consultant, date, start_time=None, end_time=None):
    validate_unavailability_fields(date, start_time, end_time)
    User.objects.select_for_update().get(pk=consultant.pk)
    block = Unavailability.objects.create(
        consultant=consultant,
        date=date,
        start_time=start_time,
        end_time=end_time,
    )
    active = Appointment.objects.filter(
        consultant=consultant,
        status__in=Appointment.ACTIVE_STATUSES,
    ).select_related("student")
    cancelled = 0
    for appointment in active:
        if _falls_in_unavailability(_local_dt(appointment.visit_at), block):
            appointment.status = Appointment.Status.CANCELLED
            appointment.save(update_fields=["status", "updated_at"])
            notify(
                appointment.student,
                Notification.Kind.BOOKING_CANCELLED,
                appointment,
                "Your appointment was cancelled because the consultant marked that time unavailable.",
            )
            cancelled += 1
    return block, cancelled
