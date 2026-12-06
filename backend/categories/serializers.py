from rest_framework import serializers
from .models import Category
from django.contrib.contenttypes.models import ContentType
from uploads.models import Image
from uploads.supabase_storage import upload_to_supabase
import uuid

# Serializer for Django's built-in ContentType model
class ContentTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContentType
        fields = '__all__'  # Include all fields in the serialized output

class CategorySerializer(serializers.ModelSerializer):
    children = serializers.SerializerMethodField(read_only=True)
    images = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = Category
        fields = '__all__'

    def get_children(self, obj):
        children = obj.children.all()
        return CategorySerializer(children, many=True).data

    def get_images(self, obj):
        # Use prefetched GenericRelation images sorted in Python to avoid N+1 SQL queries
        imgs = sorted(obj.images.all(), key=lambda img: img.order)
        return [
            {
                'id': img.id,
                'image_path': img.image_path,
                'alt': img.alt,
                'order': img.order,
            }
            for img in imgs
        ]

    def create(self, validated_data):
        # Remove content_type if it's accidentally passed
        validated_data.pop('content_type', None)
        
        category = Category.objects.create(**validated_data)
        
        # Handle image uploads
        request = self.context.get('request')
        if request and hasattr(request, 'FILES'):
            images_data = request.FILES.getlist('images')
            for idx, image_file in enumerate(images_data):
                file_bytes = image_file.read()
                ext = image_file.name.split('.')[-1]
                filename = f"category_{category.id}_{idx}_{uuid.uuid4().hex[:8]}.{ext}"
                destination_path = f"categories/{filename}"
                public_url = upload_to_supabase(file_bytes, destination_path, image_file.content_type)
                if public_url:
                    Image.objects.create(content_object=category, image_path=public_url, alt=category.name)
                
        return category

    def update(self, instance, validated_data):
        # Remove content_type if it's accidentally passed
        validated_data.pop('content_type', None)
        
        category = super().update(instance, validated_data)
        
        # Handle image updates
        request = self.context.get('request')
        if request and hasattr(request, 'FILES'):
            images_data = request.FILES.getlist('images')
            if images_data:
                # Clear existing images before adding new ones
                instance.images.all().delete()
                for idx, image_file in enumerate(images_data):
                    file_bytes = image_file.read()
                    ext = image_file.name.split('.')[-1]
                    filename = f"category_{category.id}_{idx}_{uuid.uuid4().hex[:8]}.{ext}"
                    destination_path = f"categories/{filename}"
                    public_url = upload_to_supabase(file_bytes, destination_path, image_file.content_type)
                    if public_url:
                        Image.objects.create(content_object=category, image_path=public_url, alt=category.name)
                    
        return category
