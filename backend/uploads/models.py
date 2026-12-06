from django.db import models
from django.contrib.contenttypes.fields import GenericForeignKey
from django.contrib.contenttypes.models import ContentType
from django.utils import timezone

class Image(models.Model):
    image_path = models.CharField(max_length=500)  
    alt = models.CharField(max_length=200)
    content_type = models.ForeignKey(ContentType, on_delete=models.CASCADE)
    object_id = models.PositiveIntegerField()
    content_object = GenericForeignKey('content_type', 'object_id')
    order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(default=timezone.now)  # Use default instead of auto_now_add

    class Meta:
        db_table = 'app_image'
        indexes = [
            models.Index(fields=['content_type', 'object_id']),
        ]

    def __str__(self):
        return f"Image with alt text: {self.alt}"
    
    def delete(self, *args, **kwargs):
        # Call the superclass delete method
        super().delete(*args, **kwargs)

class UserImage(models.Model):
    image_path = models.CharField(max_length=500)  
    alt = models.CharField(max_length=200)
    content_type = models.ForeignKey(ContentType, on_delete=models.CASCADE)
    object_id = models.PositiveIntegerField()
    content_object = GenericForeignKey('content_type', 'object_id')
    order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(default=timezone.now)  # Use default instead of auto_now_add

    class Meta:
        db_table = 'app_user_image'
        indexes = [
            models.Index(fields=['content_type', 'object_id']),
        ]

    def __str__(self):
        return f"Image with alt text: {self.alt}"
    
    def delete(self, *args, **kwargs):
        # Call the superclass delete method
        super().delete(*args, **kwargs)

class MediaFile(models.Model):
    """
    A global table to track all uploaded media files in Supabase,
    regardless of whether they are attached to a specific Django model.
    """
    file_path = models.CharField(max_length=500)
    original_filename = models.CharField(max_length=255)
    file_size = models.PositiveIntegerField(null=True, blank=True)
    content_type_str = models.CharField(max_length=50, help_text="e.g. 'banner', 'product', 'post'")
    content_id = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = 'app_media_file'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['content_type_str', 'content_id']),
            models.Index(fields=['created_at']),
        ]

    def __str__(self):
        return f"{self.original_filename} ({self.content_type_str}/{self.content_id})"