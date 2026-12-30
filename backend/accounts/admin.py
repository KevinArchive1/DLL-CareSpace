from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ("username", "display_name", "course", "email", "role", "is_active", "is_staff")
    list_filter = ("role", "course", "is_active", "is_staff")
    fieldsets = UserAdmin.fieldsets + (
        (
            "DLL CareSpace",
            {"fields": ("role", "display_name", "course", "consultation_courses")},
        ),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        (
            "DLL CareSpace",
            {"fields": ("role", "display_name", "course", "consultation_courses", "email")},
        ),
    )
