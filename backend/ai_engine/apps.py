from django.apps import AppConfig


class AiEngineConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'ai_engine'
    verbose_name = 'AI Engine & Promotional Intelligence'

    def ready(self):
        # Register cache invalidation signals for AIConfiguration changes
        import ai_engine.services.key_manager  # noqa: F401
