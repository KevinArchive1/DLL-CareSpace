from rest_framework import serializers

from .models import Message


class MessageSerializer(serializers.ModelSerializer):
    sender_name = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = ("id", "appointment", "sender", "sender_name", "body", "created_at", "read_at")
        read_only_fields = fields

    @staticmethod
    def get_sender_name(obj):
        return obj.sender.display_name or obj.sender.username


class MessageCreateSerializer(serializers.Serializer):
    body = serializers.CharField(max_length=2000, trim_whitespace=True)

    def validate_body(self, value):
        if not value.strip():
            raise serializers.ValidationError("Message cannot be empty.")
        return value
