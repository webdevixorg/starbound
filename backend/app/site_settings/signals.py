from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from django.core.cache import cache
from .models import SiteSettings
import logging

logger = logging.getLogger(__name__)

@receiver(post_save, sender=SiteSettings)
@receiver(post_delete, sender=SiteSettings)
def invalidate_site_settings_cache(sender, instance, **kwargs):
    """
    Invalidate cache when site settings are updated.
    """
    try:
        if hasattr(cache, 'delete_pattern'):
            cache.delete_pattern('*:views.decorators.cache.cache_page*')
            cache.delete_pattern('*views.decorators.cache.cache_header*')
            logger.info("Site settings cache invalidated successfully.")
        else:
            cache.clear()
            logger.info("Full cache cleared due to site settings update.")
    except Exception as e:
        logger.error(f"Failed to invalidate cache on site settings change: {e}")
