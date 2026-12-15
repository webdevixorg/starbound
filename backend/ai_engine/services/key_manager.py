import logging
from typing import Optional, Tuple

from django.core.cache import cache
from django.db.models import F
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver
from django.utils import timezone

from ai_engine.models import AIConfiguration

logger = logging.getLogger(__name__)

CACHE_KEY_ACTIVE = "ai_engine:active_config"
CACHE_KEY_FALLBACK = "ai_engine:fallback_configs"
CACHE_TTL = 60  # 60-second in-memory/Redis TTL


def _reset_usage_if_new_day(config: AIConfiguration) -> None:
    today = timezone.localdate()
    if config.usage_reset_date != today:
        AIConfiguration.objects.filter(pk=config.pk).update(
            usage_count=0,
            usage_reset_date=today,
        )
        config.usage_count = 0
        config.usage_reset_date = today


class KeyManager:
    """
    Centralized runtime credential retrieval with 60-second caching,
    daily token budget enforcement, instant cache invalidation on admin updates,
    and secondary failover support.
    """

    @classmethod
    def get_active_credentials(cls) -> Tuple[str, str, str]:
        """
        Retrieve the active decrypted API key and model config from cache or Neon DB.
        Returns a tuple: (decrypted_api_key, model_name, config_id)
        """
        cached = cache.get(CACHE_KEY_ACTIVE)
        if cached:
            return cached

        candidates = list(
            AIConfiguration.objects.filter(is_active=True).order_by("-updated_at")
        )
        if not candidates:
            raise RuntimeError("No active AI configuration found in Neon DB.")

        selected: Optional[AIConfiguration] = None
        for cfg in candidates:
            _reset_usage_if_new_day(cfg)
            if not cfg.encrypted_api_key:
                continue
            if cfg.daily_token_limit > 0 and cfg.usage_count >= cfg.daily_token_limit:
                logger.warning(
                    "Skipping AI config %s (%s): daily token limit reached (%s/%s).",
                    cfg.id,
                    cfg.key_name,
                    cfg.usage_count,
                    cfg.daily_token_limit,
                )
                continue
            selected = cfg
            break

        if not selected:
            raise RuntimeError(
                "All active AI configurations have exhausted their daily token limits or lack valid keys."
            )

        result = (
            selected.encrypted_api_key,
            selected.model_name,
            str(selected.id),
        )
        cache.set(CACHE_KEY_ACTIVE, result, timeout=CACHE_TTL)
        return result

    @classmethod
    def get_fallback_credentials(
        cls, failed_config_id: Optional[str] = None
    ) -> Optional[Tuple[str, str, str]]:
        """
        Retrieve a secondary active configuration for automated failover when the
        primary key hits quota limits or upstream errors.
        """
        qs = AIConfiguration.objects.filter(is_active=True).order_by("-updated_at")
        if failed_config_id:
            qs = qs.exclude(id=failed_config_id)

        for cfg in qs:
            _reset_usage_if_new_day(cfg)
            if not cfg.encrypted_api_key:
                continue
            if cfg.daily_token_limit > 0 and cfg.usage_count >= cfg.daily_token_limit:
                continue
            return (cfg.encrypted_api_key, cfg.model_name, str(cfg.id))

        return None

    @classmethod
    def record_usage(cls, config_id: str, tokens_used: int) -> None:
        """Increment daily token usage counter safely without triggering full signal flushes."""
        if not config_id or not tokens_used or tokens_used <= 0:
            return
        today = timezone.localdate()
        # Reset counter first if date rolled over
        AIConfiguration.objects.filter(pk=config_id).exclude(
            usage_reset_date=today
        ).update(usage_count=0, usage_reset_date=today)

        AIConfiguration.objects.filter(pk=config_id).update(
            usage_count=F("usage_count") + int(tokens_used)
        )

    @classmethod
    def invalidate_cache(cls) -> None:
        cache.delete(CACHE_KEY_ACTIVE)
        cache.delete(CACHE_KEY_FALLBACK)


@receiver([post_save, post_delete], sender=AIConfiguration)
def flush_ai_key_cache(sender, instance, **kwargs):
    """Instantly invalidates cached configurations upon admin dashboard modifications."""
    KeyManager.invalidate_cache()
