from django.urls import path

from .views import (
    AppointmentActionView,
    AppointmentListCreateView,
    AvailabilityView,
    NotificationListView,
    NotificationReadView,
    UnavailabilityDetailView,
    UnavailabilityListCreateView,
)

urlpatterns = [
    path("appointments/", AppointmentListCreateView.as_view(), name="appointments"),
    path("appointments/availability/", AvailabilityView.as_view(), name="availability"),
    path("appointments/notifications/", NotificationListView.as_view(), name="notifications"),
    path(
        "appointments/notifications/<int:pk>/read/",
        NotificationReadView.as_view(),
        name="notification-read",
    ),
    path(
        "appointments/unavailability/",
        UnavailabilityListCreateView.as_view(),
        name="unavailability",
    ),
    path(
        "appointments/unavailability/<int:pk>/",
        UnavailabilityDetailView.as_view(),
        name="unavailability-detail",
    ),
    path(
        "appointments/<int:pk>/confirm/",
        AppointmentActionView.as_view(action="confirm"),
        name="appointment-confirm",
    ),
    path(
        "appointments/<int:pk>/reject/",
        AppointmentActionView.as_view(action="reject"),
        name="appointment-reject",
    ),
    path(
        "appointments/<int:pk>/cancel/",
        AppointmentActionView.as_view(action="cancel"),
        name="appointment-cancel",
    ),
    path(
        "appointments/<int:pk>/complete/",
        AppointmentActionView.as_view(action="complete"),
        name="appointment-complete",
    ),
]
