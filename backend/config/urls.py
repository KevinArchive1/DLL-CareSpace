"""URL configuration for DLL CareSpace."""
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include("accounts.urls")),
    path("api/v1/", include("booking.urls")),
    path("api/v1/", include("chat.urls")),
]
