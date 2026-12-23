"""Create or reset the first administrator account."""
import getpass

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

User = get_user_model()


class Command(BaseCommand):
    help = "Create an admin account, or reset the password of an existing one with --reset."

    def add_arguments(self, parser):
        parser.add_argument("--username", default="admin")
        parser.add_argument("--email", default="")
        parser.add_argument("--password", default="")
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Set a new password for an existing account.",
        )

    def handle(self, *args, **options):
        username = options["username"]
        email = options["email"]
        password = options["password"]
        UserModel = User

        existing = UserModel.objects.filter(username=username).first()
        if existing and not options["reset"]:
            raise CommandError(
                f"Username '{username}' already exists. Use --reset to set a new password."
            )
        if not existing and options["reset"]:
            raise CommandError(f"No account with username '{username}' exists.")

        if not password:
            password = getpass.getpass("Password: ")
            confirm = getpass.getpass("Password (again): ")
            if password != confirm:
                raise CommandError("Passwords do not match.")

        if existing:
            existing.set_password(password)
            existing.role = UserModel.Role.ADMIN
            existing.is_staff = True
            existing.is_superuser = True
            existing.is_active = True
            existing.save()
            self.stdout.write(self.style.SUCCESS(f"Updated admin account '{username}'."))
            return

        user = UserModel.objects.create_user(
            username=username,
            email=email,
            password=password,
            role=UserModel.Role.ADMIN,
            display_name="Administrator",
            is_staff=True,
            is_superuser=True,
        )
        self.stdout.write(
            self.style.SUCCESS(f"Created admin account '{user.username}' (id={user.pk}).")
        )
