from rest_framework import serializers
from .models import Banner

class BannerSerializer(serializers.ModelSerializer):
    images = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = Banner
        fields = '__all__'

    def get_images(self, obj):
        imgs = obj.images.order_by('order').values('id', 'image_path', 'alt', 'order')
        return list(imgs)
