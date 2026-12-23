from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    class Role(models.TextChoices):
        STUDENT = "student", "Student"
        CONSULTANT = "consultant", "Consultant"
        ADMIN = "admin", "Admin"

    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.STUDENT,
        db_index=True,
    )
    display_name = models.CharField(max_length=150, blank=True)

    @property
    def is_admin_role(self):
        return self.role == self.Role.ADMIN

    @property
    def is_consultant_role(self):
        return self.role == self.Role.CONSULTANT

    @property
    def is_student_role(self):
        return self.role == self.Role.STUDENT

    def __str__(self):
        return self.display_name or self.username
