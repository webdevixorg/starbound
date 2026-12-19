import time
from django.core.management.base import BaseCommand

from accounting.services.job_queue import process_next_job, recover_stale_jobs


class Command(BaseCommand):
    help = "Run the durable PostgreSQL SKIP LOCKED background worker for Logivis automation."

    def add_arguments(self, parser):
        parser.add_argument(
            "--once",
            action="store_true",
            help="Drain all currently due jobs and exit immediately.",
        )
        parser.add_argument(
            "--sleep",
            type=float,
            default=3.0,
            help="Seconds to sleep between queue polls when idle (default: 3.0).",
        )

    def handle(self, *args, **options):
        run_once = options["once"]
        sleep_s = max(0.5, float(options["sleep"]))
        self.stdout.write(self.style.SUCCESS("Starting Logivis durable automation worker..."))

        last_recovery = 0.0
        while True:
            now = time.monotonic()
            if now - last_recovery >= 120.0:
                rec = recover_stale_jobs(stale_minutes=15)
                if rec["reclaimed_background_jobs"] or rec["recovered_stale_videos"]:
                    self.stdout.write(f"Recovered stale jobs: {rec}")
                last_recovery = now

            job = process_next_job()
            if job:
                self.stdout.write(
                    f"Processed {job.job_type} [{job.idempotency_key}] -> {job.status}"
                )
                continue

            if run_once:
                self.stdout.write(self.style.SUCCESS("Queue drained (--once). Exiting."))
                break
            time.sleep(sleep_s)
