from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    class Role(models.TextChoices):
        STUDENT = "student", "Student"
        CONSULTANT = "consultant", "Consultant"
        ADMIN = "admin", "Admin"

    class Course(models.TextChoices):
        DHRS = "DHRS", "Diploma in Hotel and Restaurant Services"
        ABELS = "ABELS", "Bachelor of Arts in English Language Studies"
        BSA = "BSA", "Bachelor of Science in Accountancy"
        BSAIS = "BSAIS", "Bachelor of Science in Accounting Information System"
        BSE = "BSE", "Bachelor of Science in Entrepreneurship"
        BSIT = "BSIT", "Bachelor of Science in Information Technology"
        BSPA = "BSPA", "Bachelor of Science in Public Administration"
        BSSW = "BSSW", "Bachelor of Science in Social Work"
        BTVTED = "BTVTEd", "Bachelor of Technical-Vocational Teacher Education"

    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.STUDENT,
        db_index=True,
    )
    display_name = models.CharField(max_length=150, blank=True)
    course = models.CharField(max_length=16, choices=Course.choices, blank=True)
    # Courses a consultant can advise on. Stored as a list of Course codes.
    consultation_courses = models.JSONField(default=list, blank=True)

    def __str__(self):
        return self.display_name or self.username

    def consultation_course_labels(self):
        labels = dict(self.Course.choices)
        return [labels[code] for code in self.consultation_courses if code in labels]


class AdminActivity(models.Model):
    """One change an admin made. This log answers "who changed what"."""

    class Action(models.TextChoices):
        ACCOUNT_CREATED = "account_created", "Account created"
        ACCOUNT_UPDATED = "account_updated", "Account updated"
        ACCOUNT_DEACTIVATED = "account_deactivated", "Account deactivated"
        OFFICE_HOURS_UPDATED = "office_hours_updated", "Office hours updated"
        PASSWORD_RESET = "password_reset", "Password reset"

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="admin_activities",
    )
    action = models.CharField(max_length=40, choices=Action.choices, db_index=True)
    target = models.CharField(max_length=150, blank=True)
    detail = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name_plural = "admin activity"

    def __str__(self):
        return f"{self.actor} {self.get_action_display()} {self.target}"

    @classmethod
    def record(cls, actor, action, target="", detail=""):
        return cls.objects.create(
            actor=actor, action=action, target=target[:150], detail=detail[:300]
        )


class PasswordResetRequest(models.Model):
    """One "I forgot my password" ask from a person.

    The admin sees the request with the account that uses that email, then sets
    a new password or dismisses the request.
    """

    class Status(models.TextChoices):
        PENDING = "pending", "Waiting for the admin"
        DONE = "done", "Password set"
        DISMISSED = "dismissed", "Dismissed"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="password_requests",
    )
    # The email the person typed. It can differ from the email on the account.
    email = models.EmailField(max_length=254, blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    handled_at = models.DateTimeField(null=True, blank=True)
    handled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="handled_password_requests",
    )

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.user} · {self.get_status_display()}"
