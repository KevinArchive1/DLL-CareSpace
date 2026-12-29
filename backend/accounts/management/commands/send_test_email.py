import smtplib

from django.conf import settings
from django.core.mail import send_mail
from django.core.management.base import BaseCommand, CommandError

APP_PASSWORD_HINT = (
    "The mail server did not accept the login. Check EMAIL_HOST_USER and "
    "EMAIL_HOST_PASSWORD in backend/.env. For Brevo, use the Login value and "
    "an SMTP key from app.brevo.com/settings/keys/smtp (not the account "
    "password and not an API key)."
)


class Command(BaseCommand):
    """Send one test message and show the real SMTP error if it fails."""

    help = "Send a test email to the given address."

    def add_arguments(self, parser):
        parser.add_argument("address", help="Recipient email address.")

    def handle(self, *args, **options):
        address = options["address"]
        self.stdout.write(f"Backend: {settings.EMAIL_BACKEND}")
        if settings.EMAIL_HOST:
            self.stdout.write(
                f"Host: {settings.EMAIL_HOST}:{settings.EMAIL_PORT} "
                f"TLS={settings.EMAIL_USE_TLS} SSL={settings.EMAIL_USE_SSL}"
            )
            self.stdout.write(f"User: {settings.EMAIL_HOST_USER}")
        self.stdout.write(f"From: {settings.DEFAULT_FROM_EMAIL}")
        try:
            send_mail(
                "DLL CareSpace test email",
                "This is a test message from DLL CareSpace.",
                settings.DEFAULT_FROM_EMAIL,
                [address],
                fail_silently=False,
            )
        except smtplib.SMTPAuthenticationError:
            raise CommandError(APP_PASSWORD_HINT)
        except smtplib.SMTPServerDisconnected:
            # Gmail closes the link after a rejected login.
            raise CommandError(f"The email did not send. {APP_PASSWORD_HINT}")
        except Exception as exc:
            raise CommandError(f"The email did not send: {exc}")
        self.stdout.write(self.style.SUCCESS(f"Email sent to {address}."))
