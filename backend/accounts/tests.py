from io import StringIO

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

User = get_user_model()

PASSWORD = "CareSpace123!"


class AuthTests(APITestCase):
    def test_student_self_registration_is_always_student(self):
        response = self.client.post(
            reverse("register"),
            {
                "username": "2024-001",
                "email": "student@example.edu",
                "display_name": "Ana",
                "password": PASSWORD,
                "role": User.Role.ADMIN,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(username="2024-001")
        self.assertEqual(user.role, User.Role.STUDENT)
        self.assertTrue(user.check_password(PASSWORD))

    def test_login_me_refresh_and_logout(self):
        User.objects.create_user(username="admin", password=PASSWORD, role=User.Role.ADMIN)
        response = self.client.post(
            reverse("token-obtain"),
            {"username": "admin", "password": PASSWORD},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        access = response.data["access"]
        refresh = response.data["refresh"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        me = self.client.get(reverse("me"))
        self.assertEqual(me.status_code, status.HTTP_200_OK)
        self.assertEqual(me.data["role"], User.Role.ADMIN)

        refreshed = self.client.post(
            reverse("token-refresh"), {"refresh": refresh}, format="json"
        )
        self.assertEqual(refreshed.status_code, status.HTTP_200_OK)
        new_refresh = refreshed.data["refresh"]

        logout = self.client.post(
            reverse("logout"), {"refresh": new_refresh}, format="json"
        )
        self.assertEqual(logout.status_code, status.HTTP_205_RESET_CONTENT)
        reuse = self.client.post(
            reverse("token-refresh"), {"refresh": new_refresh}, format="json"
        )
        self.assertEqual(reuse.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_unauthenticated_me_is_rejected(self):
        self.assertEqual(self.client.get(reverse("me")).status_code, status.HTTP_401_UNAUTHORIZED)

    def test_change_password_revokes_other_sessions(self):
        user = User.objects.create_user(username="s1", password=PASSWORD, role=User.Role.STUDENT)
        old_refresh = str(RefreshToken.for_user(user))
        self.client.force_authenticate(user=user)
        response = self.client.post(
            reverse("change-password"),
            {"old_password": PASSWORD, "new_password": "NewCareSpace123!"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(user.check_password("NewCareSpace123!"))
        self.assertEqual(
            self.client.post(
                reverse("token-refresh"), {"refresh": old_refresh}, format="json"
            ).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )


class ConsultantListTests(APITestCase):
    def test_only_active_consultants_listed_for_authenticated_users(self):
        User.objects.create_user(username="c1", password=PASSWORD, role=User.Role.CONSULTANT)
        User.objects.create_user(
            username="c2", password=PASSWORD, role=User.Role.CONSULTANT, is_active=False
        )
        User.objects.create_user(username="s1", password=PASSWORD, role=User.Role.STUDENT)
        student = User.objects.get(username="s1")
        self.client.force_authenticate(user=student)
        response = self.client.get(reverse("consultants"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual([item["username"] for item in response.data], ["c1"])


class CreateAdminCommandTests(APITestCase):
    def test_create_admin_and_reset(self):
        out = StringIO()
        call_command(
            "create_admin",
            username="firstadmin",
            email="admin@example.edu",
            password=PASSWORD,
            stdout=out,
        )
        admin = User.objects.get(username="firstadmin")
        self.assertEqual(admin.role, User.Role.ADMIN)
        self.assertTrue(admin.is_superuser)
        self.assertTrue(admin.check_password(PASSWORD))

        call_command(
            "create_admin",
            username="firstadmin",
            password="ResetCareSpace123!",
            reset=True,
            stdout=out,
        )
        admin.refresh_from_db()
        self.assertTrue(admin.check_password("ResetCareSpace123!"))


class AdminAccountTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            username="admin", password=PASSWORD, role=User.Role.ADMIN
        )
        self.client.force_authenticate(user=self.admin)

    def test_non_admin_cannot_manage_accounts(self):
        student = User.objects.create_user(
            username="s1", password=PASSWORD, role=User.Role.STUDENT
        )
        self.client.force_authenticate(user=student)
        self.assertEqual(
            self.client.get(reverse("admin-accounts")).status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_admin_creates_and_deactivates_consultant(self):
        response = self.client.post(
            reverse("admin-accounts"),
            {
                "username": "counselor1",
                "email": "counselor@example.edu",
                "display_name": "Ms. Reyes",
                "role": User.Role.CONSULTANT,
                "password": PASSWORD,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        consultant = User.objects.get(username="counselor1")
        self.assertEqual(consultant.role, User.Role.CONSULTANT)

        delete = self.client.delete(
            reverse("admin-account-detail", args=[consultant.pk])
        )
        self.assertEqual(delete.status_code, status.HTTP_204_NO_CONTENT)
        consultant.refresh_from_db()
        self.assertFalse(consultant.is_active)

    def test_admin_cannot_demote_or_deactivate_self(self):
        detail = reverse("admin-account-detail", args=[self.admin.pk])
        self.assertEqual(
            self.client.patch(
                detail, {"role": User.Role.CONSULTANT}, format="json"
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.delete(detail).status_code, status.HTTP_400_BAD_REQUEST
        )
        self.admin.refresh_from_db()
        self.assertEqual(self.admin.role, User.Role.ADMIN)
        self.assertTrue(self.admin.is_active)

    def test_deactivating_a_second_admin_keeps_one_active(self):
        second_admin = User.objects.create_user(
            username="admin2", password=PASSWORD, role=User.Role.ADMIN
        )
        detail = reverse("admin-account-detail", args=[second_admin.pk])
        self.assertEqual(
            self.client.patch(detail, {"is_active": False}, format="json").status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(User.objects.filter(role=User.Role.ADMIN, is_active=True).count(), 1)
        self.assertEqual(
            self.client.delete(reverse("admin-account-detail", args=[self.admin.pk]))
            .status_code,
            status.HTTP_400_BAD_REQUEST,
        )
