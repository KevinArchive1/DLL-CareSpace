from rest_framework import serializers

from .models import Appointment, Notification, Unavailability
from .services import create_appointment, validate_unavailability_fields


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

    class Meta:
        model = Appointment
        fields = (
            "id",
            "student",
            "student_name",
            "consultant",
            "consultant_name",
            "visit_at",
            "topic",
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
