from django.core.management.base import BaseCommand

from booking.services import send_visit_reminders


class Command(BaseCommand):
    """Send one reminder for each confirmed visit that starts within a day."""

    help = "Notify both people about confirmed visits that start within a day."

    def handle(self, *args, **options):
        sent = send_visit_reminders()
        self.stdout.write(self.style.SUCCESS(f"Sent {sent} visit reminder(s)."))
