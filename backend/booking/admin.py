from django.contrib import admin

from .models import Appointment, Notification, Unavailability


@admin.register(Unavailability)
class UnavailabilityAdmin(admin.ModelAdmin):
    list_display = ("consultant", "date", "start_time", "end_time")
    list_filter = ("date", "consultant")


@admin.register(Appointment)
class AppointmentAdmin(admin.ModelAdmin):
    list_display = ("student", "consultant", "visit_at", "status", "topic")
    list_filter = ("status", "visit_at")
    search_fields = ("student__username", "consultant__username", "topic")


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ("recipient", "kind", "is_read", "created_at")
    list_filter = ("kind", "is_read")
