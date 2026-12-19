import logging

from django.db import transaction
from django.db.models.signals import post_save
from django.dispatch import receiver

from orders.models import Order

logger = logging.getLogger(__name__)


@receiver(post_save, sender=Order)
def trigger_accounting_on_order_lifecycle(sender, instance: Order, created: bool, **kwargs):
    """
    Order lifecycle automation hook:
      - `confirmed`: enqueues durable `order_fulfillment` BackgroundJob (stock, ledger, PDF invoice, courier, Zoho email)
      - `cancelled`: if a sale journal was already posted, automatically creates a RefundRequest
        (auto-reversing under threshold or pausing at WAITING_APPROVAL for HITL sign-off)
    Never raises into checkout or order update requests.
    """
    order_id = instance.id
    fulfillment = (instance.fulfillment or "").strip().lower()

    if fulfillment == "confirmed":
        def _enqueue_fulfillment():
            try:
                from accounting.services.job_queue import enqueue_job

                enqueue_job(
                    job_type="order_fulfillment",
                    payload={"order_id": order_id},
                    idempotency_key=f"order_fulfillment:{order_id}",
                    max_attempts=4,
                )
            except Exception:
                logger.exception("Could not enqueue order_fulfillment job for Order #%s", order_id)

        try:
            transaction.on_commit(_enqueue_fulfillment)
        except Exception:
            logger.exception("Could not register on_commit hook for Order #%s", order_id)

    elif fulfillment == "cancelled":
        def _maybe_queue_refund():
            try:
                from accounting.models import JournalEntry
                from accounting.services.automation_extensions import create_refund_request

                if JournalEntry.objects.filter(reference=f"ORD-{order_id}-SALE", is_posted=True).exists():
                    order_obj = Order.objects.select_related("user").filter(pk=order_id).first()
                    if order_obj:
                        create_refund_request(order_obj, reason="Order cancelled after confirmation")
            except Exception:
                logger.exception("Could not create automatic refund request for Order #%s", order_id)

        try:
            transaction.on_commit(_maybe_queue_refund)
        except Exception:
            logger.exception("Could not register refund on_commit hook for Order #%s", order_id)
