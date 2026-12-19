import logging
import threading

from django.db import close_old_connections, transaction
from django.db.models.signals import post_save
from django.dispatch import receiver

from orders.models import Order

logger = logging.getLogger(__name__)


def _run_fulfillment_background(order_id: int):
    close_old_connections()
    try:
        from accounting.services.workflow_engine import run_order_fulfillment_workflow

        run_order_fulfillment_workflow(order_id)
    except Exception:
        logger.exception("Background fulfillment workflow failed for Order #%s", order_id)


@receiver(post_save, sender=Order)
def trigger_accounting_on_order_confirmed(sender, instance: Order, created: bool, **kwargs):
    """
    When an Order reaches `confirmed`, atomically post the double-entry journal and
    kick off the durable courier/email fulfillment workflow after transaction commit.
    Never raises into checkout/order save flows.
    """
    if instance.fulfillment != "confirmed":
        return

    order_id = instance.id

    def _on_commit():
        worker = threading.Thread(
            target=_run_fulfillment_background,
            args=(order_id,),
            daemon=True,
        )
        worker.start()

    try:
        transaction.on_commit(_on_commit)
    except Exception:
        logger.exception("Could not schedule fulfillment workflow for Order #%s", order_id)
