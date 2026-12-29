from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode


def password_reset_link(user):
    """Build the frontend link that lets a user set a new password."""
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    base = (getattr(settings, "FRONTEND_URL", "") or "http://localhost:5173").rstrip("/")
    return f"{base}/reset-password?uid={uid}&token={token}"


def send_password_reset_email(user):
    """Send the reset link. A bad address raises, so the caller sees the error."""
    name = user.display_name or user.username
    link = password_reset_link(user)
    subject = "Reset your DLL CareSpace password"
    body = (
        f"Hello {name},\n\n"
        "Someone asked to reset the password for your DLL CareSpace account.\n"
        "Open this link to set a new password:\n\n"
        f"{link}\n\n"
        "The link works one time and expires after 3 days.\n"
        "If you did not ask for this, ignore this email. Your password stays the same.\n\n"
        "DLL CareSpace\n"
    )
    send_mail(
        subject,
        body,
        getattr(settings, "DEFAULT_FROM_EMAIL", "DLL CareSpace <no-reply@dllcarespace.local>"),
        [user.email],
        fail_silently=False,
    )
