from django.core.management.base import BaseCommand

from core.models import User


class Command(BaseCommand):
    help = "Disable manager accounts belonging only to demo clubs"

    def handle(self, *args, **options):
        accounts = User.objects.filter(
            club__is_demo=True,
            username__startswith="demo-manager",
            role=User.Roles.CLUB_MANAGER,
            is_active=True,
        )
        usernames = list(accounts.values_list("username", flat=True))
        count = accounts.update(is_active=False)
        if not count:
            self.stdout.write("No active demo-manager accounts found.")
            return
        self.stdout.write(self.style.SUCCESS(
            f"Disabled {count} demo account(s): {', '.join(usernames)}"
        ))
