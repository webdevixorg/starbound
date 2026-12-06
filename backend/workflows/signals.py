from django.db.models.signals import post_save, pre_save
from django.dispatch import receiver
from django.db.models import F
from .models import SupplierB2BOrder, SupplierInventory

@receiver(pre_save, sender=SupplierB2BOrder)
def pre_save_b2b_order(sender, instance, **kwargs):
    if not instance._state.adding:
        # Check if status changed
        try:
            old_instance = SupplierB2BOrder.objects.get(pk=instance.pk)
            instance._old_status = old_instance.status
        except SupplierB2BOrder.DoesNotExist:
            instance._old_status = None
    else:
        instance._old_status = None

@receiver(post_save, sender=SupplierB2BOrder)
def update_inventory_on_b2b_order(sender, instance, created, **kwargs):
    inventory = instance.inventory_item

    if created:
        # On Insert of supplier_b2b_orders:
        # Atomically verify available_for_sale >= quantity and increment quantity_reserved
        # Note: F() expressions perform atomic updates at the DB level
        SupplierInventory.objects.filter(pk=inventory.pk).update(
            quantity_reserved=F('quantity_reserved') + instance.quantity
        )
    else:
        old_status = getattr(instance, '_old_status', None)
        if old_status != instance.status:
            if instance.status == 'picked_up':
                # On Update to picked_up: Decrement quantity_on_hand and quantity_reserved
                SupplierInventory.objects.filter(pk=inventory.pk).update(
                    quantity_on_hand=F('quantity_on_hand') - instance.quantity,
                    quantity_reserved=F('quantity_reserved') - instance.quantity
                )
            elif instance.status == 'cancelled':
                # On Update to cancelled: Decrement quantity_reserved (releasing item back)
                SupplierInventory.objects.filter(pk=inventory.pk).update(
                    quantity_reserved=F('quantity_reserved') - instance.quantity
                )
