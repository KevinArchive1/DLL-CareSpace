from django.urls import path
from rest_framework_simplejwt.views import TokenVerifyView

from .views import (
    AdminAccountDetailView,
    AdminAccountListCreateView,
    ChangePasswordView,
    ConsultantListView,
    LoginView,
    LogoutView,
    MeView,
    RefreshView,
    RegisterView,
)

urlpatterns = [
    path("auth/token/", LoginView.as_view(), name="token-obtain"),
    path("auth/token/refresh/", RefreshView.as_view(), name="token-refresh"),
    path("auth/token/verify/", TokenVerifyView.as_view(), name="token-verify"),
    path("auth/logout/", LogoutView.as_view(), name="logout"),
    path("auth/me/", MeView.as_view(), name="me"),
    path("auth/register/", RegisterView.as_view(), name="register"),
    path("auth/change-password/", ChangePasswordView.as_view(), name="change-password"),
    path("consultants/", ConsultantListView.as_view(), name="consultants"),
    path("admin/accounts/", AdminAccountListCreateView.as_view(), name="admin-accounts"),
    path(
        "admin/accounts/<int:pk>/",
        AdminAccountDetailView.as_view(),
        name="admin-account-detail",
    ),
]
