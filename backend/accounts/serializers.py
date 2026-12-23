from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "display_name",
            "role",
            "is_active",
            "date_joined",
        )
        read_only_fields = ("id", "role", "is_active", "date_joined")


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])

    class Meta:
        model = User
        fields = ("username", "email", "display_name", "password")

    def create(self, validated_data):
        password = validated_data.pop("password")
        user = User(role=User.Role.STUDENT, **validated_data)
        user.set_password(password)
        user.save()
        return user


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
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
            "display_name",
            "role",
            "is_active",
            "is_staff",
            "password",
            "date_joined",
        )
        read_only_fields = ("id", "date_joined")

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
