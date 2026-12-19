from django.core.management.base import BaseCommand

from accounting.services.automation_extensions import process_due_replenishment_reminders


class Command(BaseCommand):
    help = "Send all due 6-month customer replenishment reminder emails via Zoho Mail."

    def handle(self, *args, **options):
        res = process_due_replenishment_reminders()
        self.stdout.write(self.style.SUCCESS(f"Replenishment run complete: {res}"))
