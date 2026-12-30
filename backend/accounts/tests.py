from io import StringIO
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.management import call_command
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

User = get_user_model()

PASSWORD = "CareSpace123!"


class AuthTests(APITestCase):
    def setUp(self):
        # Throttle counters live in the cache, so each test starts clean.
        cache.clear()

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

    def test_duplicate_registration_does_not_reveal_existing_username(self):
        payload = {
            "username": "2024-555",
            "email": "first@example.edu",
            "display_name": "First Student",
            "password": PASSWORD,
        }
        self.assertEqual(
            self.client.post(reverse("register"), payload, format="json").status_code,
            status.HTTP_201_CREATED,
        )

        duplicate = self.client.post(
            reverse("register"),
            {**payload, "email": "second@example.edu"},
            format="json",
        )
        self.assertEqual(duplicate.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(list(duplicate.data.keys()), ["non_field_errors"])
        message = str(duplicate.data["non_field_errors"][0])
        self.assertIn("Registration failed", message)
        self.assertNotIn("already exists", message.lower())
        self.assertNotIn("2024-555", message)
        self.assertEqual(User.objects.filter(username="2024-555").count(), 1)

    def test_registration_notifies_active_admins_only(self):
        from booking.models import Notification

        admin = User.objects.create_user(
            username="admin", password=PASSWORD, role=User.Role.ADMIN
        )
        User.objects.create_user(
            username="old-admin",
            password=PASSWORD,
            role=User.Role.ADMIN,
            is_active=False,
        )
        response = self.client.post(
            reverse("register"),
            {
                "username": "2024-777",
                "email": "new@example.edu",
                "display_name": "New Student",
                "password": PASSWORD,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        alerts = Notification.objects.filter(kind=Notification.Kind.ACCOUNT_CREATED)
        self.assertEqual(list(alerts.values_list("recipient_id", flat=True)), [admin.pk])
        self.assertIn("New Student", alerts.first().message)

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

    def test_user_can_edit_own_display_name_and_email_only(self):
        user = User.objects.create_user(
            username="s1", password=PASSWORD, role=User.Role.STUDENT,
            display_name="Old Name", email="old@example.edu",
        )
        self.client.force_authenticate(user=user)
        response = self.client.patch(
            reverse("me"),
            {
                "display_name": "New Name",
                "email": "new@example.edu",
                "role": "admin",
                "is_active": False,
                "course": "BSIT",
                "username": "hacker",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertEqual(user.display_name, "New Name")
        self.assertEqual(user.email, "new@example.edu")
        self.assertEqual(user.role, User.Role.STUDENT)
        self.assertTrue(user.is_active)
        self.assertEqual(user.course, "")
        self.assertEqual(user.username, "s1")

    def test_user_cannot_save_an_invalid_email(self):
        user = User.objects.create_user(
            username="s2", password=PASSWORD, role=User.Role.CONSULTANT, email="ok@example.edu"
        )
        self.client.force_authenticate(user=user)
        response = self.client.patch(
            reverse("me"), {"email": "not-an-email"}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        user.refresh_from_db()
        self.assertEqual(user.email, "ok@example.edu")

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


    def test_login_is_rate_limited(self):
        User.objects.create_user(username="admin", password=PASSWORD, role=User.Role.ADMIN)
        codes = []
        for _ in range(11):
            response = self.client.post(
                reverse("token-obtain"),
                {"username": "admin", "password": "WrongPass123!"},
                format="json",
            )
            codes.append(response.status_code)
        self.assertEqual(codes[:10], [status.HTTP_401_UNAUTHORIZED] * 10)
        self.assertEqual(codes[10], status.HTTP_429_TOO_MANY_REQUESTS)

    def test_register_is_rate_limited(self):
        codes = []
        for index in range(6):
            response = self.client.post(
                reverse("register"),
                {
                    "username": f"2024-90{index}",
                    "email": f"s{index}@example.edu",
                    "display_name": f"Student {index}",
                    "password": PASSWORD,
                },
                format="json",
            )
            codes.append(response.status_code)
        self.assertEqual(codes[:5], [status.HTTP_201_CREATED] * 5)
        self.assertEqual(codes[5], status.HTTP_429_TOO_MANY_REQUESTS)

    def test_logout_rejects_another_users_refresh_token(self):
        User.objects.create_user(username="owner", password=PASSWORD, role=User.Role.STUDENT)
        other = User.objects.create_user(username="other", password=PASSWORD, role=User.Role.STUDENT)
        login = self.client.post(
            reverse("token-obtain"),
            {"username": "owner", "password": PASSWORD},
            format="json",
        )
        self.client.force_authenticate(user=other)
        response = self.client.post(
            reverse("logout"), {"refresh": login.data["refresh"]}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        refreshed = self.client.post(
            reverse("token-refresh"), {"refresh": login.data["refresh"]}, format="json"
        )
        self.assertEqual(refreshed.status_code, status.HTTP_200_OK)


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

    def test_consultant_picks_courses_and_students_see_them(self):
        consultant = User.objects.create_user(
            username="c1", password=PASSWORD, role=User.Role.CONSULTANT
        )
        self.client.force_authenticate(user=consultant)
        response = self.client.patch(
            reverse("me"),
            {"consultation_courses": ["BSIT", "BSA", "BSIT"]},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["consultation_courses"], ["BSIT", "BSA"])

        student = User.objects.create_user(
            username="s1", password=PASSWORD, role=User.Role.STUDENT
        )
        self.client.force_authenticate(user=student)
        listed = self.client.get(reverse("consultants"))
        self.assertEqual(listed.data[0]["consultation_courses"], ["BSIT", "BSA"])
        self.assertEqual(
            listed.data[0]["consultation_course_labels"],
            [
                "Bachelor of Science in Information Technology",
                "Bachelor of Science in Accountancy",
            ],
        )

    def test_unknown_course_code_is_rejected(self):
        consultant = User.objects.create_user(
            username="c1", password=PASSWORD, role=User.Role.CONSULTANT
        )
        self.client.force_authenticate(user=consultant)
        response = self.client.patch(
            reverse("me"), {"consultation_courses": ["NOPE"]}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        consultant.refresh_from_db()
        self.assertEqual(consultant.consultation_courses, [])

    def test_student_cannot_set_consultation_courses(self):
        student = User.objects.create_user(
            username="s1", password=PASSWORD, role=User.Role.STUDENT
        )
        self.client.force_authenticate(user=student)
        response = self.client.patch(
            reverse("me"), {"consultation_courses": ["BSIT"]}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        student.refresh_from_db()
        self.assertEqual(student.consultation_courses, [])


class CreateAdminCommandTests(APITestCase):
    @patch(
        "accounts.management.commands.create_admin.getpass.getpass",
        side_effect=[PASSWORD, PASSWORD],
    )
    def test_create_admin_and_reset(self, prompt):
        out = StringIO()
        call_command(
            "create_admin",
            username="firstadmin",
            email="admin@example.edu",
            stdout=out,
        )
        admin = User.objects.get(username="firstadmin")
        self.assertEqual(admin.role, User.Role.ADMIN)
        self.assertTrue(admin.is_superuser)
        self.assertTrue(admin.check_password(PASSWORD))

        prompt.side_effect = ["ResetCareSpace123!", "ResetCareSpace123!"]
        call_command(
            "create_admin",
            username="firstadmin",
            reset=True,
            stdout=out,
        )
        admin.refresh_from_db()
        self.assertTrue(admin.check_password("ResetCareSpace123!"))

    def test_password_option_is_not_accepted(self):
        with self.assertRaises(TypeError):
            call_command(
                "create_admin",
                username="firstadmin",
                password=PASSWORD,
                stdout=StringIO(),
            )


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

    def test_admin_can_set_consultant_courses(self):
        consultant = User.objects.create_user(
            username="counselor3", password=PASSWORD, role=User.Role.CONSULTANT
        )
        updated = self.client.patch(
            reverse("admin-account-detail", args=[consultant.pk]),
            {"consultation_courses": ["BSSW", "ABELS"]},
            format="json",
        )
        self.assertEqual(updated.status_code, status.HTTP_200_OK)
        consultant.refresh_from_db()
        self.assertEqual(consultant.consultation_courses, ["BSSW", "ABELS"])

    def test_is_staff_cannot_be_set_through_the_api(self):
        response = self.client.post(
            reverse("admin-accounts"),
            {
                "username": "counselor2",
                "display_name": "Ms. Cruz",
                "role": User.Role.CONSULTANT,
                "password": PASSWORD,
                "is_staff": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        consultant = User.objects.get(username="counselor2")
        self.assertFalse(consultant.is_staff)

        updated = self.client.patch(
            reverse("admin-account-detail", args=[consultant.pk]),
            {"is_staff": True},
            format="json",
        )
        self.assertEqual(updated.status_code, status.HTTP_200_OK)
        consultant.refresh_from_db()
        self.assertFalse(consultant.is_staff)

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


class PasswordRequestTests(APITestCase):
    """A person asks from the sign-in page. The admin answers with a new password."""

    def setUp(self):
        cache.clear()
        self.student = User.objects.create_user(
            username="2024-900",
            password=PASSWORD,
            role=User.Role.STUDENT,
            email="student900@example.edu",
        )
        self.admin = User.objects.create_user(
            username="request-admin", password=PASSWORD, role=User.Role.ADMIN
        )

    def test_request_reaches_the_admin_and_the_admin_sets_a_password(self):
        from .models import PasswordResetRequest

        asked = self.client.post(
            reverse("password-reset"),
            {"email": "Student900@example.edu"},
            format="json",
        )
        self.assertEqual(asked.status_code, status.HTTP_200_OK)
        request_row = PasswordResetRequest.objects.get(user=self.student)
        self.assertEqual(request_row.status, PasswordResetRequest.Status.PENDING)

        self.client.force_authenticate(user=self.admin)
        listed = self.client.get(reverse("admin-password-requests"))
        self.assertEqual(listed.status_code, status.HTTP_200_OK)
        self.assertEqual(listed.data[0]["username"], "2024-900")
        self.assertEqual(listed.data[0]["account_email"], "student900@example.edu")
        self.assertEqual(listed.data[0]["email"], "Student900@example.edu")

        saved = self.client.post(
            reverse("admin-password-request-detail", args=[request_row.pk]),
            {"new_password": "FreshSpace-2026!"},
            format="json",
        )
        self.assertEqual(saved.status_code, status.HTTP_200_OK)
        request_row.refresh_from_db()
        self.assertEqual(request_row.status, PasswordResetRequest.Status.DONE)
        self.assertEqual(request_row.handled_by, self.admin)
        self.student.refresh_from_db()
        self.assertTrue(self.student.check_password("FreshSpace-2026!"))
        self.assertEqual(self.client.get(reverse("admin-password-requests")).data, [])

    def test_unknown_email_creates_no_request_and_tells_nothing(self):
        from .models import PasswordResetRequest

        reply = self.client.post(
            reverse("password-reset"), {"email": "nobody@example.edu"}, format="json"
        )
        self.assertEqual(reply.status_code, status.HTTP_200_OK)
        self.assertEqual(PasswordResetRequest.objects.count(), 0)
        self.assertNotIn("nobody@example.edu", str(reply.data))

    def test_a_second_ask_does_not_make_a_duplicate(self):
        from .models import PasswordResetRequest

        for _ in range(2):
            self.client.post(
                reverse("password-reset"), {"email": self.student.email}, format="json"
            )
        self.assertEqual(PasswordResetRequest.objects.filter(user=self.student).count(), 1)

    def test_a_student_cannot_read_password_requests(self):
        self.client.force_authenticate(user=self.student)
        self.assertEqual(
            self.client.get(reverse("admin-password-requests")).status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_dismiss_keeps_the_old_password(self):
        from .models import PasswordResetRequest

        self.client.post(
            reverse("password-reset"), {"email": self.student.email}, format="json"
        )
        request_row = PasswordResetRequest.objects.get(user=self.student)
        self.client.force_authenticate(user=self.admin)
        dismissed = self.client.delete(
            reverse("admin-password-request-detail", args=[request_row.pk])
        )
        self.assertEqual(dismissed.status_code, status.HTTP_204_NO_CONTENT)
        request_row.refresh_from_db()
        self.assertEqual(request_row.status, PasswordResetRequest.Status.DISMISSED)
        self.student.refresh_from_db()
        self.assertTrue(self.student.check_password(PASSWORD))
