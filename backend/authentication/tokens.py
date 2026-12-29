from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken

# Custom serializer to extend the default JWT token response
class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    token_class = RefreshToken
    
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)

        # Check for specific workflow profiles safely
        staff_type = None
        if user is not None and getattr(user, 'is_superuser', False):
            role = 'admin'
        elif user is not None and hasattr(user, 'supplier_profile'):
            role = 'supplier'
        elif user is not None and hasattr(user, 'service_center_profile'):
            role = 'service_center'
        elif user is not None and (hasattr(user, 'staff_profile') or getattr(user, 'is_staff', False)):
            role = 'staff'
            if hasattr(user, 'staff_profile'):
                staff_type = user.staff_profile.staff_type
        elif user is not None and hasattr(user, 'groups'):
            role = user.groups.values_list('name', flat=True).first() or "Customer"
        else:
            role = "Customer"

        token['role'] = role
        if staff_type:
            token['staff_type'] = staff_type
        return token

    def validate(self, attrs):
        from django.contrib.auth import get_user_model

        UserModel = get_user_model()
        raw_identifier = (attrs.get(self.username_field) or '').strip()
        raw_password = attrs.get('password') or ''
        if raw_identifier and not UserModel.objects.filter(username=raw_identifier).exists():
            matched = UserModel.objects.filter(username__iexact=raw_identifier, is_active=True).first()
            if matched is None and '@' in raw_identifier:
                for candidate in UserModel.objects.filter(email__iexact=raw_identifier, is_active=True).order_by('-date_joined'):
                    if candidate.check_password(raw_password):
                        matched = candidate
                        break
            if matched is not None:
                attrs = {**attrs, self.username_field: matched.username}

        # Call the base class's validate method to get the default token data
        data = super().validate(attrs)

        # Add custom fields to the response (not the token itself)
        user = self.user

        # Check for specific workflow profiles safely
        staff_type = None
        if user is not None and getattr(user, 'is_superuser', False):
            role = 'admin'
        elif user is not None and hasattr(user, 'supplier_profile'):
            role = 'supplier'
        elif user is not None and hasattr(user, 'service_center_profile'):
            role = 'service_center'
        elif user is not None and (hasattr(user, 'staff_profile') or getattr(user, 'is_staff', False)):
            role = 'staff'
            if hasattr(user, 'staff_profile'):
                staff_type = user.staff_profile.staff_type
        elif user is not None and hasattr(user, 'groups'):
            role = user.groups.values_list('name', flat=True).first() or "Customer"
        else:
            # Fallback to Customer
            role = "Customer"

        # Add the role to the response data
        data['role'] = role
        if staff_type:
            data['staff_type'] = staff_type

        return data
