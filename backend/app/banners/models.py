from django.db import models
from django.contrib.contenttypes.fields import GenericRelation

class Banner(models.Model):
    title = models.CharField(max_length=200, blank=True, default='')
    subtitle = models.CharField(max_length=200, blank=True, default='')
    link = models.CharField(max_length=500, blank=True, default='')
    position = models.CharField(max_length=100, db_index=True)
    active = models.BooleanField(default=True)
    
    # GenericRelation to uploads.Image
    images = GenericRelation('uploads.Image')

    class Meta:
        db_table = 'app_banner'
        
    def __str__(self):
        return f"{self.position} - {self.title or 'Banner'}"
