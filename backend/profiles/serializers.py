from rest_framework import serializers
from django.conf import settings
from django.contrib.auth.models import User, Group 
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from .models import Order, Notification, Profile, Update, Wishlist
from uploads.models import UserImage
from app.product.serializers import ProductSerializer
from django.conf import settings

class UserSerializer(serializers.ModelSerializer):
    username = serializers.CharField(read_only=True)
    full_name = serializers.SerializerMethodField(read_only=True)
    current_password = serializers.CharField(write_only=True, required=False)
    new_password = serializers.CharField(write_only=True, required=False)
    confirm_password = serializers.CharField(write_only=True, required=False)
    groups = serializers.PrimaryKeyRelatedField(many=True, read_only=True)

    class Meta:  # type: ignore[override]
        model = User
        fields = [
            'id', 'username', 'full_name', 'email', 'first_name', 'last_name',
            'current_password', 'new_password', 'confirm_password', 'groups'
        ]

    def get_full_name(self, obj):
        staff_profile = getattr(obj, 'staff_profile', None)
        if staff_profile and (staff_profile.full_name or '').strip():
            return staff_profile.full_name.strip()
        combined = f"{obj.first_name or ''} {obj.last_name or ''}".strip()
        return combined or obj.username or ''

    def validate(self, attrs):
        """Validate password change fields.
        Requires and verifies `current_password` whenever an existing user changes their password.
        """
        user = self.instance
        new_password = attrs.get('new_password')
        confirm_password = attrs.get('confirm_password')
        current_password = attrs.get('current_password')

        if new_password or confirm_password:
            if user is not None:
                if not current_password:
                    raise serializers.ValidationError(
                        {"current_password": "Current password is required to set a new password."}
                    )
                if not user.check_password(current_password):
                    raise serializers.ValidationError(
                        {"current_password": "Current password is incorrect."}
                    )
            if new_password != confirm_password:
                raise serializers.ValidationError(
                    {"confirm_password": "The two password fields didn't match."}
                )
            try:
                validate_password(new_password, user=user)
            except ValidationError as e:
                raise serializers.ValidationError({"new_password": e.messages})
        elif user is not None and current_password:
            if not user.check_password(current_password):
                raise serializers.ValidationError({"current_password": "Current password is incorrect."})

        return attrs

    def update(self, instance, validated_data):
        # Update user attributes
        instance.email = validated_data.get('email', instance.email)
        instance.first_name = validated_data.get('first_name', instance.first_name)
        instance.last_name = validated_data.get('last_name', instance.last_name)

        # Update password if provided
        new_password = validated_data.get('new_password')
        if new_password:
            instance.set_password(new_password)

        instance.save()
        return instance


class PublicUserSerializer(serializers.ModelSerializer):
    class Meta:  # type: ignore[override]
        model = User
        fields = ['id', 'username', 'first_name', 'last_name']


class PublicProfileSerializer(serializers.ModelSerializer):
    """Non-PII public profile representation (omits email, phone, street address, postal_code, DOB)."""
    user = PublicUserSerializer(read_only=True)
    image_path = serializers.SerializerMethodField()

    class Meta:  # type: ignore[override]
        model = Profile
        fields = ['id', 'user', 'image_path', 'bio', 'city', 'country']

    def get_image_path(self, obj):
        if not getattr(obj, 'image_id', None):
            return None
        try:
            image = obj.image
            if image and image.image_path:
                return f"{settings.MEDIA_URL}{image.image_path}"
            return None
        except Exception:
            return None


class ProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer()
    image_path = serializers.SerializerMethodField()

    class Meta:  # type: ignore[override]
        model = Profile
        fields = ['id', 'user', 'image_path', 'bio', 'phone', 'address', 'city', 'region', 'postal_code', 'country', 'date_of_birth']


    def get_image_path(self, obj):
        """Return the image path for the profile.
        Handles both the modern `image` FK and legacy `image_id`.
        """
        if not getattr(obj, 'image_id', None):
            return None
        try:
            # Access the related object — may raise DoesNotExist if FK is stale
            image = obj.image
            if image and image.image_path:
                return f"{settings.MEDIA_URL}{image.image_path}"
            return None
        except Exception:
            # Stale FK — self-heal by clearing it
            try:
                obj.__class__.objects.filter(pk=obj.pk).update(image=None)
            except Exception:
                pass
            return None
    def update(self, instance, validated_data):
        # Handle user data updates
        user_data = validated_data.pop('user', {})
        if user_data:
            user = instance.user
            user.email = user_data.get('email', user.email)
            user.first_name = user_data.get('first_name', user.first_name)
            user.last_name = user_data.get('last_name', user.last_name)
            user.save()


        # Update other profile fields
        profile_fields = ['bio', 'phone', 'address', 'city', 'region', 'postal_code', 'country', 'date_of_birth', 'image_id']
        for field in profile_fields:
            if field in validated_data:
                setattr(instance, field, validated_data[field])

        instance.save()
        return instance



class WishlistSerializer(serializers.ModelSerializer):
    product = ProductSerializer(read_only=True)  # Nest the ProductSerializer

    class Meta:  # type: ignore[override]
        model = Wishlist
        fields = '__all__'

class OrderSerializer(serializers.ModelSerializer):
    class Meta:  # type: ignore[override]
        model = Order
        fields = '__all__'

class NotificationSerializer(serializers.ModelSerializer):
    class Meta:  # type: ignore[override]
        model = Notification
        fields = '__all__'

class UpdateSerializer(serializers.ModelSerializer):
    class Meta:  # type: ignore[override]
        model = Update
        fields = '__all__'

