from rest_framework.permissions import BasePermission

from .models import User


class IsAdmin(BasePermission):
    """Allows access only to users with the admin role."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == User.Role.ADMIN
        )


class IsConsultant(BasePermission):
    """Allows access only to users with the consultant role."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == User.Role.CONSULTANT
        )


class IsStudent(BasePermission):
    """Allows access only to users with the student role."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == User.Role.STUDENT
        )
