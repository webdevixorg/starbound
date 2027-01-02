from rest_framework import serializers
from .models import Review
from app.product.models import Product  
from profiles.models import Profile
from django.core.exceptions import ObjectDoesNotExist

class ReviewSerializer(serializers.ModelSerializer):
    product = serializers.SerializerMethodField(read_only=True)
    product_id = serializers.PrimaryKeyRelatedField(
        queryset=Product.objects.all(), source='product', write_only=True
    )
    Name = serializers.SerializerMethodField()
    Email = serializers.SerializerMethodField()
    ProfileImage = serializers.SerializerMethodField()
    Role = serializers.SerializerMethodField()

    class Meta: # type: ignore
        model = Review
        fields = [
            'id', 'rating', 'comment', 'created_at', 'status',
            'product', 'product_id', 'Name', 'Email', 'ProfileImage', 'Role'
        ]

    def get_product(self, obj):
        if obj.product:
            first_cat = obj.product.categories.first()
            first_img = obj.product.images.first() if hasattr(obj.product, 'images') else None
            image_url = getattr(first_img, 'image_path', None) if first_img else None
            return {
                "id": obj.product.id,
                "title": obj.product.title,
                "slug": obj.product.slug,
                "category": first_cat.name if first_cat else "Auto Parts",
                "image": image_url,
            }
        return None

    def get_Name(self, obj):
        user = obj.user
        if user:
            full_name = f"{user.first_name} {user.last_name}".strip()
            return full_name if full_name else user.username
        return None

    def get_Email(self, obj):
        return obj.user.email if obj.user else None

    def get_ProfileImage(self, obj):
        user = obj.user
        if not user:
            return None

        try:
            profile = user.profile  # assuming OneToOneField on Profile model: user = models.OneToOneField(User)
            image_url = profile.image.image_path if profile.image else None
            # fallback if image_path is set
            if image_url:
                request = self.context.get('request')
                return request.build_absolute_uri(image_url) if request else image_url
            return None
        except ObjectDoesNotExist:
            return None

    def get_Role(self, obj):
        user = obj.user
        if not user:
            return None
        try:
            profile = user.profile
            return profile.bio
        except ObjectDoesNotExist:
            return None
