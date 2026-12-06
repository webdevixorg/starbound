from rest_framework import serializers
from authentication.serializers import UserSerializer
from uploads.serializers import ImageSerializer
from .models import Product
from categories.models import Category
from entities.models import Entity
from uploads.models import Image  
import bleach


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name', 'slug', 'parent']


class EntitySerializer(serializers.ModelSerializer):
    parent_name = serializers.CharField(source='parent.name', read_only=True)
    grandparent_name = serializers.CharField(source='parent.parent.name', read_only=True)

    class Meta:
        model = Entity
        fields = ['id', 'name', 'slug', 'type', 'parent', 'parent_name', 'grandparent_name']


class ProductSerializer(serializers.ModelSerializer):
    author = UserSerializer(read_only=True, source='user')
    images = serializers.SerializerMethodField()
    categories = CategorySerializer(many=True, read_only=True)  # Return full category objects with names
    categories_write = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all(), 
        many=True, 
        write_only=True, 
        source='categories',
        required=False
    )  # For writing category IDs
    location_name = serializers.CharField(source='location.name', read_only=True)
    subcategory_name = serializers.CharField(source='subcategory.name', read_only=True)
    sublocation_name = serializers.CharField(source='sublocation.name', read_only=True)
    
    # Entity fields for read/write
    brand_detail = EntitySerializer(source='brand', read_only=True)
    model_detail = EntitySerializer(source='model', read_only=True)
    compatible_vehicles_detail = EntitySerializer(source='compatible_vehicles', many=True, read_only=True)
    compatible_vehicles_write = serializers.PrimaryKeyRelatedField(
        queryset=Entity.objects.all(), 
        many=True, 
        write_only=True, 
        source='compatible_vehicles',
        required=False
    )
    brand_name = serializers.CharField(read_only=True)
    model_name = serializers.CharField(read_only=True)
    full_model_name = serializers.CharField(read_only=True)

    class Meta:
        model = Product
        fields = '__all__'
        extra_kwargs = {
            'user': {'required': False, 'allow_null': True},
            'location': {'required': False, 'allow_null': True},
        }

    def get_images(self, obj):
        from django.contrib.contenttypes.models import ContentType
        content_type = ContentType.objects.get_for_model(obj)
        images = Image.objects.filter(content_type=content_type, object_id=obj.id)
        return ImageSerializer(images, many=True, context=self.context).data

    def validate_description(self, value):
        if not value:
            return ''
        allowed_tags = [
            'table', 'tbody', 'thead', 'tfoot', 'tr', 'td', 'th',
            'div', 'p', 'br', 'hr', 'span', 'strong', 'b', 'i', 'em', 'u',
            'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'a',
            'svg', 'path'
        ]
        allowed_attributes = {
            '*': ['class', 'style', 'id'],
            'td': ['style', 'colspan', 'rowspan', 'class'],
            'th': ['style', 'colspan', 'rowspan', 'class'],
            'span': ['style', 'class'],
            'a': ['href', 'target', 'rel', 'class'],
            'svg': ['class', 'fill', 'stroke', 'viewbox', 'xmlns', 'viewBox'],
            'path': ['d', 'fill-rule', 'clip-rule', 'stroke-linecap', 'stroke-linejoin', 'stroke-width', 'stroke-miterlimit', 'fill', 'stroke'],
        }
        return bleach.clean(value, tags=allowed_tags, attributes=allowed_attributes)

    def create(self, validated_data):
        # Extract and clean the description
        validated_data['description'] = self.validate_description(validated_data.get('description', ''))

        # Extract categories and compatible vehicles separately
        category_ids = validated_data.pop('categories', [])
        compatible_vehicle_ids = validated_data.pop('compatible_vehicles', [])

        # Create the product instance
        product = Product.objects.create(**validated_data)
        product.categories.set(category_ids)  
        product.compatible_vehicles.set(compatible_vehicle_ids)

        return product

    def update(self, instance, validated_data):
        if 'description' in validated_data:
            validated_data['description'] = self.validate_description(validated_data.get('description', ''))

        category_ids = validated_data.pop('categories', None)
        compatible_vehicle_ids = validated_data.pop('compatible_vehicles', None)
        
        instance = super().update(instance, validated_data)

        if category_ids is not None:
            instance.categories.set(category_ids)
            
        if compatible_vehicle_ids is not None:
            instance.compatible_vehicles.set(compatible_vehicle_ids)

        return instance

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        # Frontend expects 'price' to be the selling price, and 'compare_price' to be the original crossed-out price
        if instance.sale_price and instance.sale_price > 0:
            ret['compare_price'] = ret['price']
            ret['price'] = ret['sale_price']
        else:
            ret['compare_price'] = None
            
        return ret
