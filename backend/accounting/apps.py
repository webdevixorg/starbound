from django.apps import AppConfig


class AccountingConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "accounting"
    verbose_name = "Logivis Accounting & Workflow Automation"

    def ready(self):
        # Connect order lifecycle signals for automated bookkeeping & fulfillment
        from . import signals  # noqa: F401
