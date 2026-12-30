from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.validators import UnicodeUsernameValidator
from django.db import IntegrityError
from rest_framework import serializers

from .models import AdminActivity, PasswordResetRequest

User = get_user_model()

# One generic reply for every duplicate username. It never says that the
# account exists, so registration cannot be used to check who has an account.
REGISTRATION_ERROR = (
    "Registration failed. Check your details, or sign in if you already have an account."
)


def clean_course_list(value):
    """Keep each valid course code once, in the order the user chose."""
    if not isinstance(value, list):
        raise serializers.ValidationError("Send a list of course codes.")
    cleaned = []
    for code in value:
        if code not in User.Course.values:
            raise serializers.ValidationError(f"Unknown course: {code}.")
        if code not in cleaned:
            cleaned.append(code)
    return cleaned


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "display_name",
            "course",
            "consultation_courses",
            "role",
            "is_active",
            "date_joined",
        )
        # A person can edit only their own display name and email here. Role,
        # active state, course codes, and username belong to the admin.
        read_only_fields = (
            "id",
            "username",
            "first_name",
            "last_name",
            "course",
            "role",
            "is_active",
            "date_joined",
        )
        extra_kwargs = {
            "email": {"required": False, "allow_blank": True},
        }

    def validate_consultation_courses(self, value):
        return clean_course_list(value)

    def update(self, instance, validated_data):
        # Only consultants pick the courses they advise on.
        if instance.role != User.Role.CONSULTANT:
            validated_data.pop("consultation_courses", None)
        return super().update(instance, validated_data)


class RegisterSerializer(serializers.ModelSerializer):
    # Declared here without a UniqueValidator so the automatic "user already
    # exists" error is not returned. Duplicates are handled in validate().
    username = serializers.CharField(
        max_length=150, validators=[UnicodeUsernameValidator()]
    )
    password = serializers.CharField(write_only=True, validators=[validate_password])
    course = serializers.ChoiceField(
        choices=User.Course.choices, required=False, allow_blank=True
    )

    class Meta:
        model = User
        fields = (
            "username",
            "email",
            "first_name",
            "last_name",
            "course",
            "display_name",
            "password",
        )

    def validate(self, attrs):
        username = attrs.get("username", "").strip()
        if username and User.objects.filter(username=username).exists():
            raise serializers.ValidationError(REGISTRATION_ERROR)
        return attrs

    def create(self, validated_data):
        password = validated_data.pop("password")
        first = validated_data.get("first_name", "").strip()
        last = validated_data.get("last_name", "").strip()
        if not validated_data.get("display_name"):
            validated_data["display_name"] = f"{first} {last}".strip()
        user = User(role=User.Role.STUDENT, **validated_data)
        user.set_password(password)
        try:
            user.save()
        except IntegrityError:
            # Two sign-ups raced for the same username. Reply the same way.
            raise serializers.ValidationError(REGISTRATION_ERROR)
        return user


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, validators=[validate_password])


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, validators=[validate_password])


class AdminActivitySerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()

    class Meta:
        model = AdminActivity
        fields = ("id", "actor_name", "action", "target", "detail", "created_at")

    @staticmethod
    def get_actor_name(obj):
        if not obj.actor:
            return "System"
        return obj.actor.display_name or obj.actor.username


class AdminPasswordRequestSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source="user.username", read_only=True)
    display_name = serializers.CharField(source="user.display_name", read_only=True)
    account_email = serializers.CharField(source="user.email", read_only=True)
    role = serializers.CharField(source="user.role", read_only=True)

    class Meta:
        model = PasswordResetRequest
        fields = (
            "id",
            "username",
            "display_name",
            "account_email",
            "email",
            "role",
            "created_at",
        )


class AdminPasswordSetSerializer(serializers.Serializer):
    new_password = serializers.CharField(write_only=True, validators=[validate_password])


class AdminAccountSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True, required=False, validators=[validate_password]
    )

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "display_name",
            "course",
            "consultation_courses",
            "role",
            "is_active",
            "is_staff",
            "password",
            "date_joined",
        )
        read_only_fields = ("id", "date_joined", "is_staff")

    def validate_consultation_courses(self, value):
        return clean_course_list(value)

    def create(self, validated_data):
        password = validated_data.pop("password", None)
        if not password:
            raise serializers.ValidationError({"password": "This field is required."})
        role = validated_data.get("role", User.Role.STUDENT)
        if role == User.Role.ADMIN:
            validated_data["is_staff"] = True
            validated_data["is_superuser"] = True
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)
        new_role = validated_data.get("role", instance.role)
        if instance.role == User.Role.ADMIN and new_role != User.Role.ADMIN:
            self._guard_last_admin(instance)
            instance.is_staff = False
            instance.is_superuser = False
        elif new_role == User.Role.ADMIN:
            instance.is_staff = True
            instance.is_superuser = True
        if "is_active" in validated_data and not validated_data["is_active"]:
            self._guard_last_admin(instance)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)
        instance.save()
        return instance

    @staticmethod
    def _guard_last_admin(instance):
        if instance.role == User.Role.ADMIN and instance.is_active:
            active_admins = User.objects.filter(
                role=User.Role.ADMIN, is_active=True
            ).count()
            if active_admins <= 1:
                raise serializers.ValidationError(
                    "Cannot deactivate or demote the last active admin."
                )
