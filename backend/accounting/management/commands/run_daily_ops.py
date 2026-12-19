from django.core.management.base import BaseCommand

from accounting.services.job_queue import drain_due_jobs
from accounting.services.workflow_engine import run_daily_ops_cron


class Command(BaseCommand):
    help = "Run Logivis 08:00 LKT daily ops audit, stale job recovery, low-stock PO drafting, and replenishment reminders."

    def add_arguments(self, parser):
        parser.add_argument("--low-stock-threshold", type=int, default=5)
        parser.add_argument("--overdue-cod-days", type=int, default=5)

    def handle(self, *args, **options):
        drained = drain_due_jobs(max_jobs=30, worker_id="daily-ops-cron")
        run = run_daily_ops_cron(
            low_stock_threshold=options["low_stock_threshold"],
            overdue_cod_days=options["overdue_cod_days"],
        )
        self.stdout.write(
            self.style.SUCCESS(
                f"Daily ops audit completed: status={run.status} steps={run.completed_steps} "
                f"drained={drained['processed_count']}"
            )
        )
