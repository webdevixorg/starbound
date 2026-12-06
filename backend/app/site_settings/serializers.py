from rest_framework import serializers
from .models import SiteSettings

class SiteSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = SiteSettings
        fields = [
            'id', 
            'company_details', 
            'social_links', 
            'footer_links', 
            'front_page_config', 
            'main_menu',
            'updated_at'
        ]
        read_only_fields = ['id', 'updated_at']
