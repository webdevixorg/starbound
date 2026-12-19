import logging
import os
import socket
import threading
import uuid
from datetime import timedelta
from typing import Any, Dict, Optional

from django.db import close_old_connections, transaction
from django.utils import timezone

from accounting.models import BackgroundJob

logger = logging.getLogger(__name__)


def _default_worker_id() -> str:
    return f"{socket.gethostname()}-{os.getpid()}"[:80]


def recover_stale_jobs(stale_minutes: int = 15) -> Dict[str, int]:
    """
    Reclaim BackgroundJobs stuck in RUNNING after a worker crash/redeploy,
    and automatically transition orphaned AI SocialVideoJobs stuck > stale_minutes
    so the UI stops polling indefinitely.
    """
    cutoff = timezone.now() - timedelta(minutes=stale_minutes)

    reclaimed_bg = BackgroundJob.objects.filter(
        status=BackgroundJob.Status.RUNNING,
        locked_at__lt=cutoff,
    ).update(
        status=BackgroundJob.Status.PENDING,
        locked_at=None,
        worker_id="",
        run_after=timezone.now(),
        last_error="Reclaimed after worker restart or timeout.",
        updated_at=timezone.now(),
    )

    recovered_videos = 0
    try:
        from ai_engine.models import SocialVideoJob

        recovered_videos = SocialVideoJob.objects.filter(
            status__in=["QUEUED", "PREPARING", "GENERATING_BASE", "EXTENDING", "UPLOADING"],
            updated_at__lt=cutoff,
        ).update(
            status="FAILED",
            progress_stage="Interrupted by server restart — ready to retry",
            error_message=(
                f"Background video worker was interrupted after >{stale_minutes} minutes without heartbeat. "
                "Click Retry to run again."
            ),
            updated_at=timezone.now(),
        )
    except Exception:
        logger.debug("Skipping SocialVideoJob stale recovery check", exc_info=True)

    return {
        "reclaimed_background_jobs": reclaimed_bg,
        "recovered_stale_videos": recovered_videos,
    }


def _dispatch_job_handler(job: BackgroundJob) -> Dict[str, Any]:
    payload = job.payload or {}
    jt = job.job_type

    if jt == "order_fulfillment":
        from accounting.services.workflow_engine import run_order_fulfillment_workflow

        run = run_order_fulfillment_workflow(int(payload["order_id"]))
        return {"workflow_run_id": str(run.id), "status": run.status}

    if jt == "zoho_inbound_email":
        from accounting.services.workflow_engine import process_zoho_inbound_email

        log_entry = process_zoho_inbound_email(str(payload["log_id"]))
        return {"inbound_log_id": str(log_entry.id), "status": log_entry.status}

    if jt == "daily_ops_audit":
        from accounting.services.workflow_engine import run_daily_ops_cron

        run = run_daily_ops_cron(
            low_stock_threshold=int(payload.get("low_stock_threshold", 5)),
            overdue_cod_days=int(payload.get("overdue_cod_days", 5)),
        )
        return {"workflow_run_id": str(run.id), "status": run.status}

    if jt == "replenishment_campaigns":
        from accounting.services.automation_extensions import process_due_replenishment_reminders

        return process_due_replenishment_reminders()

    if jt == "social_video_generation":
        from ai_engine.services.social_video_service import SocialVideoService

        SocialVideoService.execute_job(str(payload["video_job_id"]))
        return {"video_job_id": str(payload["video_job_id"]), "executed": True}

    if jt == "escalation_alert":
        from integrations.zoho_mail import ZohoMailClient

        return ZohoMailClient().send_admin_alert(
            subject=str(payload.get("subject") or "Approval Required"),
            html_content=str(payload.get("html_content") or ""),
        )

    raise ValueError(f"Unknown BackgroundJob job_type: {jt}")


def process_next_job(worker_id: Optional[str] = None) -> Optional[BackgroundJob]:
    """
    Atomically claim one due PENDING/FAILED job using PostgreSQL SELECT FOR UPDATE SKIP LOCKED,
    execute it, and update status with exponential backoff on transient failures.
    """
    close_old_connections()
    wid = (worker_id or _default_worker_id())[:80]
    now = timezone.now()

    with transaction.atomic():
        job = (
            BackgroundJob.objects.select_for_update(skip_locked=True)
            .filter(
                status__in=[BackgroundJob.Status.PENDING, BackgroundJob.Status.FAILED],
                run_after__lte=now,
            )
            .order_by("run_after", "created_at")
            .first()
        )
        if not job:
            return None

        job.status = BackgroundJob.Status.RUNNING
        job.locked_at = now
        job.worker_id = wid
        job.attempts += 1
        job.save(update_fields=["status", "locked_at", "worker_id", "attempts", "updated_at"])

    try:
        result = _dispatch_job_handler(job)
        job.status = BackgroundJob.Status.COMPLETED
        job.result = result if isinstance(result, dict) else {"output": str(result)}
        job.last_error = ""
        job.locked_at = None
        job.save(update_fields=["status", "result", "last_error", "locked_at", "updated_at"])
        return job
    except Exception as exc:
        logger.exception("BackgroundJob %s (%s) attempt %s failed", job.id, job.job_type, job.attempts)
        job.last_error = str(exc)[:1500]
        job.locked_at = None
        if job.attempts >= job.max_attempts:
            job.status = BackgroundJob.Status.DEAD
            try:
                from accounting.services.automation_extensions import send_hitl_escalation_alert

                send_hitl_escalation_alert(
                    title=f"Background Job Dead-Lettered: {job.job_type}",
                    summary=(
                        f"Job <b>{job.idempotency_key}</b> failed after {job.attempts} attempts.<br/>"
                        f"Error: <code>{job.last_error[:300]}</code>"
                    ),
                    department="OPERATIONS",
                    event_key=job.idempotency_key,
                )
            except Exception:
                logger.warning("Failed sending dead-letter alert for job %s", job.id)
        else:
            backoff_seconds = min(3600, (2 ** job.attempts) * 30)
            job.status = BackgroundJob.Status.FAILED
            job.run_after = timezone.now() + timedelta(seconds=backoff_seconds)
        job.save(update_fields=["status", "last_error", "locked_at", "run_after", "updated_at"])
        return job
    finally:
        close_old_connections()


def drain_due_jobs(max_jobs: int = 20, worker_id: Optional[str] = None) -> Dict[str, Any]:
    recovery = recover_stale_jobs()
    processed = []
    for _ in range(max_jobs):
        job = process_next_job(worker_id=worker_id)
        if not job:
            break
        processed.append(
            {
                "id": str(job.id),
                "job_type": job.job_type,
                "idempotency_key": job.idempotency_key,
                "status": job.status,
            }
        )
    return {
        **recovery,
        "processed_count": len(processed),
        "processed": processed,
    }


def _drain_inline_worker(job_type: str):
    try:
        drain_due_jobs(max_jobs=5, worker_id=f"inline-{job_type}"[:80])
    except Exception:
        logger.exception("Inline queue drain failed for %s", job_type)


def enqueue_job(
    *,
    job_type: str,
    payload: Dict[str, Any],
    idempotency_key: Optional[str] = None,
    max_attempts: int = 3,
    run_after=None,
    kick_async: bool = True,
) -> BackgroundJob:
    """
    Persist a durable BackgroundJob inside PostgreSQL.
    If AUTOMATION_DEDICATED_WORKER != 'true' and kick_async is True, also wakes an
    in-process daemon thread after commit so jobs run immediately on single-service deploys.
    """
    key = (idempotency_key or f"{job_type}:{uuid.uuid4().hex[:12]}")[:140]
    due_at = run_after or timezone.now()

    job, created = BackgroundJob.objects.get_or_create(
        idempotency_key=key,
        defaults={
            "job_type": job_type,
            "payload": payload,
            "status": BackgroundJob.Status.PENDING,
            "max_attempts": max_attempts,
            "run_after": due_at,
        },
    )

    if not created and job.status in (BackgroundJob.Status.FAILED, BackgroundJob.Status.DEAD):
        job.status = BackgroundJob.Status.PENDING
        job.attempts = 0
        job.run_after = due_at
        job.last_error = ""
        job.payload = payload
        job.save(update_fields=["status", "attempts", "run_after", "last_error", "payload", "updated_at"])

    dedicated_worker = (os.environ.get("AUTOMATION_DEDICATED_WORKER") or "").strip().lower() == "true"
    if kick_async and not dedicated_worker and due_at <= timezone.now() + timedelta(seconds=5):
        def _kick():
            t = threading.Thread(target=_drain_inline_worker, args=(job_type,), daemon=True)
            t.start()

        try:
            transaction.on_commit(_kick)
        except Exception:
            _kick()

    return job
