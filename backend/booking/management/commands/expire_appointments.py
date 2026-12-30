from django.core.management.base import BaseCommand

from booking.services import expire_old_appointments


class Command(BaseCommand):
    """Close pending and confirmed appointments whose visit time has passed."""

    help = "Mark old pending requests as cancelled and old confirmed visits as completed."

    def handle(self, *args, **options):
        closed = expire_old_appointments()
        self.stdout.write(self.style.SUCCESS(f"Closed {closed} past appointment(s)."))
