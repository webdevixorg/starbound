from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from django.core.cache import cache
from .models import Product
import logging

logger = logging.getLogger(__name__)

@receiver(post_save, sender=Product)
@receiver(post_delete, sender=Product)
def invalidate_product_cache(sender, instance, **kwargs):
    """
    Invalidate cache when a product is saved or deleted.
    Using django-redis delete_pattern to clear all view caches.
    """
    try:
        if hasattr(cache, 'delete_pattern'):
            # Delete cache keys created by @cache_page
            # The default django view cache prefix is 'views.decorators.cache'
            cache.delete_pattern('*:views.decorators.cache.cache_page*')
            cache.delete_pattern('*views.decorators.cache.cache_header*')
            logger.info("Product cache invalidated successfully.")
        else:
            cache.clear()
            logger.info("Full cache cleared due to product update.")
    except Exception as e:
        logger.error(f"Failed to invalidate cache on product change: {e}")
