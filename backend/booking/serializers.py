from rest_framework import serializers

from .models import Appointment, BookingWindow, Notification, Unavailability
from .services import create_appointment, validate_unavailability_fields


class BookingWindowSerializer(serializers.ModelSerializer):
    class Meta:
        model = BookingWindow
        fields = ("open_time", "close_time", "break_start", "break_end")

    def validate(self, attrs):
        open_time = attrs.get("open_time", getattr(self.instance, "open_time", None))
        close_time = attrs.get("close_time", getattr(self.instance, "close_time", None))
        break_start = attrs.get("break_start", getattr(self.instance, "break_start", None))
        break_end = attrs.get("break_end", getattr(self.instance, "break_end", None))
        if open_time is not None and close_time is not None and open_time >= close_time:
            raise serializers.ValidationError(
                {"close_time": "Closing time must be after opening time."}
            )
        if (break_start is None) != (break_end is None):
            raise serializers.ValidationError(
                {"break_end": "Set both lunch break times, or leave both empty."}
            )
        if break_start is not None and break_end is not None:
            if break_start >= break_end:
                raise serializers.ValidationError(
                    {"break_end": "The lunch break must end after it starts."}
                )
            if open_time is not None and close_time is not None and (
                break_start < open_time or break_end > close_time
            ):
                raise serializers.ValidationError(
                    {"break_start": "The lunch break must be inside the office hours."}
                )
        return attrs


class UnavailabilitySerializer(serializers.ModelSerializer):
    class Meta:
        model = Unavailability
        fields = ("id", "date", "start_time", "end_time", "created_at")
        read_only_fields = ("id", "created_at")

    def validate(self, attrs):
        date = attrs.get("date", getattr(self.instance, "date", None))
        start = attrs.get("start_time", getattr(self.instance, "start_time", None))
        end = attrs.get("end_time", getattr(self.instance, "end_time", None))
        if date and (start is not None or end is not None or self.instance is None):
            validate_unavailability_fields(date, start, end)
        return attrs


class AppointmentSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    consultant_name = serializers.SerializerMethodField()
    consultant_courses = serializers.SerializerMethodField()

    class Meta:
        model = Appointment
        fields = (
            "id",
            "student",
            "student_name",
            "consultant",
            "consultant_name",
            "consultant_courses",
            "visit_at",
            "topic",
            "decline_reason",
            "decline_note",
            "status",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields

    @staticmethod
    def get_student_name(obj):
        return obj.student.display_name or obj.student.username

    @staticmethod
    def get_consultant_name(obj):
        return obj.consultant.display_name or obj.consultant.username

    @staticmethod
    def get_consultant_courses(obj):
        return obj.consultant.consultation_courses


class CancelSerializer(serializers.Serializer):
    """Optional reason given when an appointment is cancelled."""

    reason = serializers.CharField(
        max_length=200, required=False, allow_blank=True, default=""
    )

class DeclineSerializer(serializers.Serializer):
    """Optional reason and note a consultant gives when declining a request."""

    reason = serializers.CharField(
        max_length=120, required=False, allow_blank=True, default=""
    )
    note = serializers.CharField(
        max_length=500, required=False, allow_blank=True, default=""
    )


class AppointmentCreateSerializer(serializers.Serializer):
    consultant_id = serializers.IntegerField()
    visit_at = serializers.DateTimeField()
    topic = serializers.CharField(max_length=255, required=False, allow_blank=True)

    def create(self, validated_data):
        return create_appointment(
            student=self.context["request"].user,
            consultant_id=validated_data["consultant_id"],
            visit_at=validated_data["visit_at"],
            topic=validated_data.get("topic", ""),
        )


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ("id", "kind", "message", "appointment", "is_read", "created_at")
        read_only_fields = ("id", "kind", "message", "appointment", "created_at")
