from django.db import models
from django.core.exceptions import ValidationError

class SiteSettings(models.Model):
    """
    Singleton model to store site-wide configurations.
    """
    company_details = models.JSONField(default=dict, blank=True)
    social_links = models.JSONField(default=dict, blank=True)
    footer_links = models.JSONField(default=dict, blank=True)
    front_page_config = models.JSONField(default=dict, blank=True)
    main_menu = models.JSONField(default=list, blank=True)
    
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Site Settings"
        verbose_name_plural = "Site Settings"

    def save(self, *args, **kwargs):
        if not self.pk and SiteSettings.objects.exists():
            # if you'll not check for self.pk 
            # then error will also raised in update of exists model
            raise ValidationError('There can be only one SiteSettings instance')
        return super(SiteSettings, self).save(*args, **kwargs)

    @classmethod
    def get_settings(cls):
        obj, created = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return "Global Site Configuration"
