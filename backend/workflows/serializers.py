from rest_framework import serializers
from django.db import transaction
from django.db.models import F
from .models import (
    SupplierInventory, SupplierWalkinSale, SupplierWalkinSaleItem,
    ServiceCenterRequest, SupplierB2BOrder, StaffProfile, SupplierProfile, ServiceCenterProfile,
    ServiceType, ServiceCenterPricing, Vehicle, VehiclePartReplacement, VehicleObdScanLog,
    ObdDtcDefinition, JobCard, JobServiceItem, TransactionLedger
)

class ServiceCenterPricingSerializer(serializers.ModelSerializer):
    center_name = serializers.CharField(source='service_center.center_name', read_only=True)
    contact_name = serializers.CharField(source='service_center.contact_name', read_only=True)
    phone = serializers.CharField(source='service_center.phone', read_only=True)
    city = serializers.CharField(source='service_center.city', read_only=True)

    class Meta:
        model = ServiceCenterPricing
        fields = ['id', 'service_center', 'service_type', 'price', 'is_active', 'center_name', 'contact_name', 'phone', 'city']

class ServiceTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceType
        fields = '__all__'

class ServiceCenterProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceCenterProfile
        fields = '__all__'

import re
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password as django_validate_password
from django.core.exceptions import ValidationError as DjangoValidationError

USERNAME_REGEX = re.compile(r'^[A-Za-z0-9_.@+-]{3,150}$')


def _split_full_name(full_name: str):
    parts = (full_name or '').strip().split(None, 1)
    first_name = parts[0][:150] if parts else ''
    last_name = parts[1][:150] if len(parts) > 1 else ''
    return first_name, last_name


def _validate_username_value(raw_username: str, exclude_user_id=None) -> str:
    User = get_user_model()
    username = (raw_username or '').strip()
    if not username:
        raise serializers.ValidationError('Username is required.')
    if not USERNAME_REGEX.match(username):
        raise serializers.ValidationError(
            'Username must be 3–150 characters and contain only letters, numbers, or . _ @ + -'
        )
    qs = User.objects.filter(username__iexact=username)
    if exclude_user_id is not None:
        qs = qs.exclude(pk=exclude_user_id)
    if qs.exists():
        raise serializers.ValidationError(f"Username '{username}' is already in use.")
    return username


def _validate_email_value(raw_email: str, exclude_user_id=None) -> str:
    User = get_user_model()
    email = (raw_email or '').strip().lower()
    if not email:
        return ''
    qs = User.objects.filter(email__iexact=email)
    if exclude_user_id is not None:
        qs = qs.exclude(pk=exclude_user_id)
    if qs.exists():
        raise serializers.ValidationError(f"Email '{email}' is already registered to another account.")
    return email


def _validate_password_value(raw_password: str, user=None) -> str:
    password = raw_password or ''
    if len(password) < 8:
        raise serializers.ValidationError('Password must be at least 8 characters long.')
    try:
        django_validate_password(password, user=user)
    except DjangoValidationError as exc:
        raise serializers.ValidationError(list(exc.messages))
    return password


class StaffProfileSerializer(serializers.ModelSerializer):
    user_id = serializers.IntegerField(source='user.id', read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    first_name = serializers.CharField(source='user.first_name', read_only=True)
    last_name = serializers.CharField(source='user.last_name', read_only=True)
    is_active = serializers.BooleanField(source='user.is_active', read_only=True)
    is_staff = serializers.BooleanField(source='user.is_staff', read_only=True)
    is_superuser = serializers.BooleanField(source='user.is_superuser', read_only=True)
    date_joined = serializers.DateTimeField(source='user.date_joined', read_only=True)
    last_login = serializers.DateTimeField(source='user.last_login', read_only=True)
    staff_type_label = serializers.CharField(source='get_staff_type_display', read_only=True)
    assigned_requests_count = serializers.SerializerMethodField()

    class Meta:
        model = StaffProfile
        fields = [
            'id',
            'user',
            'user_id',
            'username',
            'email',
            'first_name',
            'last_name',
            'full_name',
            'staff_type',
            'staff_type_label',
            'phone',
            'vehicle_number',
            'active_status',
            'is_active',
            'is_staff',
            'is_superuser',
            'date_joined',
            'last_login',
            'assigned_requests_count',
        ]
        read_only_fields = ['id', 'user']

    def get_assigned_requests_count(self, obj) -> int:
        annotated = getattr(obj, '_assigned_requests_count', None)
        if annotated is not None:
            return int(annotated)
        return obj.assigned_requests.count()


class StaffCreateSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=255)
    username = serializers.CharField(max_length=150, required=False, allow_blank=True)
    email = serializers.EmailField(required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, min_length=8, max_length=128)
    staff_type = serializers.ChoiceField(
        choices=[c[0] for c in StaffProfile.STAFF_TYPE_CHOICES],
        default='delivery_agent',
    )
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True, default='')
    vehicle_number = serializers.CharField(max_length=50, required=False, allow_blank=True, default='')
    active_status = serializers.BooleanField(required=False, default=True)

    def validate_full_name(self, value):
        cleaned = (value or '').strip()
        if not cleaned:
            raise serializers.ValidationError('Full name is required.')
        return cleaned

    def validate_username(self, value):
        if not (value or '').strip():
            return ''
        return _validate_username_value(value)

    def validate_email(self, value):
        return _validate_email_value(value)

    def validate_password(self, value):
        return _validate_password_value(value)


class StaffUpdateSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=255, required=False)
    username = serializers.CharField(max_length=150, required=False)
    email = serializers.EmailField(required=False, allow_blank=True)
    staff_type = serializers.ChoiceField(
        choices=[c[0] for c in StaffProfile.STAFF_TYPE_CHOICES],
        required=False,
    )
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    vehicle_number = serializers.CharField(max_length=50, required=False, allow_blank=True)
    active_status = serializers.BooleanField(required=False)
    new_password = serializers.CharField(
        write_only=True,
        required=False,
        allow_blank=True,
        max_length=128,
    )

    def validate_full_name(self, value):
        cleaned = (value or '').strip()
        if not cleaned:
            raise serializers.ValidationError('Full name cannot be empty.')
        return cleaned

    def validate_username(self, value):
        profile = self.context.get('profile')
        exclude_id = profile.user_id if profile is not None else None
        return _validate_username_value(value, exclude_user_id=exclude_id)

    def validate_email(self, value):
        profile = self.context.get('profile')
        exclude_id = profile.user_id if profile is not None else None
        return _validate_email_value(value, exclude_user_id=exclude_id)

    def validate_new_password(self, value):
        if not value:
            return ''
        profile = self.context.get('profile')
        user = profile.user if profile is not None else None
        return _validate_password_value(value, user=user)


class StaffUsernameUpdateSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)

    def validate_username(self, value):
        profile = self.context.get('profile')
        exclude_id = profile.user_id if profile is not None else None
        return _validate_username_value(value, exclude_user_id=exclude_id)


class StaffPasswordChangeSerializer(serializers.Serializer):
    new_password = serializers.CharField(write_only=True, min_length=8, max_length=128)
    confirm_password = serializers.CharField(write_only=True, required=False, allow_blank=True)

    def validate(self, attrs):
        new_pw = attrs.get('new_password') or ''
        confirm_pw = attrs.get('confirm_password')
        if confirm_pw is not None and confirm_pw != '' and new_pw != confirm_pw:
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})
        profile = self.context.get('profile')
        user = profile.user if profile is not None else None
        _validate_password_value(new_pw, user=user)
        return attrs


class SupplierInventorySerializer(serializers.ModelSerializer):
    available_for_sale = serializers.ReadOnlyField()

    class Meta:
        model = SupplierInventory
        fields = '__all__'

class WalkinSaleItemSerializer(serializers.Serializer):
    sku = serializers.CharField()
    quantity = serializers.IntegerField(min_value=1)

class WalkinSaleSerializer(serializers.Serializer):
    items = WalkinSaleItemSerializer(many=True)
    sale_type = serializers.ChoiceField(choices=['retail', 'wholesale'], default='retail')

    def validate(self, data):
        # Validate stock availability
        supplier = self.context['request'].user.supplier_profile
        for item in data['items']:
            try:
                inventory = SupplierInventory.objects.get(supplier=supplier, sku=item['sku'])
                if inventory.available_for_sale < item['quantity']:
                    raise serializers.ValidationError(f"Not enough available stock for SKU {item['sku']}")
                item['inventory_item'] = inventory
            except SupplierInventory.DoesNotExist:
                raise serializers.ValidationError(f"SKU {item['sku']} not found in your inventory")
        return data

    def create(self, validated_data):
        supplier = self.context['request'].user.supplier_profile
        items = validated_data.pop('items')
        sale_type = validated_data.get('sale_type', 'retail')
        
        with transaction.atomic():
            total_amount = 0
            sale = SupplierWalkinSale.objects.create(supplier=supplier, sale_type=sale_type, total_amount=0)
            
            for item in items:
                inventory = item['inventory_item']
                qty = item['quantity']
                
                # Determine price based on sale_type
                if sale_type == 'wholesale' and inventory.logivis_price:
                    price = inventory.logivis_price
                else:
                    price = inventory.selling_price
                
                # Deduct from quantity_on_hand
                SupplierInventory.objects.filter(pk=inventory.pk).update(
                    quantity_on_hand=F('quantity_on_hand') - qty
                )
                
                SupplierWalkinSaleItem.objects.create(
                    sale=sale,
                    inventory_item=inventory,
                    quantity=qty,
                    price_at_sale=price
                )
                total_amount += price * qty
            
            sale.total_amount = total_amount
            sale.save()
            
        return sale

class ServiceCenterRequestSerializer(serializers.ModelSerializer):
    service_center_name = serializers.CharField(source='service_center.center_name', read_only=True)
    service_center_details = serializers.SerializerMethodField(read_only=True)
    pickup_details = serializers.SerializerMethodField(read_only=True)
    assigned_staff_details = serializers.SerializerMethodField(read_only=True)
    job_card_summary = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = ServiceCenterRequest
        fields = '__all__'
        read_only_fields = ['service_center', 'status', 'assigned_staff']

    def get_service_center_details(self, obj):
        sc = getattr(obj, 'service_center', None)
        if not sc:
            return None
        return {
            'id': sc.id,
            'center_name': sc.center_name or '',
            'contact_name': sc.contact_name or '',
            'phone': sc.phone or '',
            'address': sc.address or '',
            'city': sc.city or '',
        }

    def get_pickup_details(self, obj):
        # Prefer the latest non-cancelled B2B supplier order linked to this request
        b2b_orders = list(obj.b2b_orders.all())
        active_order = next((o for o in b2b_orders if o.status != 'cancelled'), None)
        if active_order and getattr(active_order, 'supplier', None):
            supplier = active_order.supplier
            inv = getattr(active_order, 'inventory_item', None)
            return {
                'source_type': 'supplier',
                'b2b_order_id': str(active_order.id),
                'b2b_status': active_order.status,
                'delivery_method': active_order.delivery_method,
                'name': supplier.shop_name or 'Supplier',
                'contact_name': supplier.contact_person or '',
                'phone': supplier.phone or '',
                'address': supplier.address or '',
                'sku': inv.sku if inv else (obj.oem_or_sku or ''),
                'part_name': inv.part_name if inv else obj.part_name,
            }
        return {
            'source_type': 'warehouse',
            'b2b_order_id': None,
            'b2b_status': None,
            'delivery_method': 'agent',
            'name': 'Logivis Central Warehouse',
            'contact_name': 'Dispatch Desk',
            'phone': '',
            'address': '',
            'sku': obj.oem_or_sku or '',
            'part_name': obj.part_name,
        }

    def get_assigned_staff_details(self, obj):
        staff = getattr(obj, 'assigned_staff', None)
        if not staff:
            return None
        return {
            'id': staff.id,
            'full_name': staff.full_name or '',
            'staff_type': staff.staff_type,
            'phone': staff.phone or '',
            'vehicle_number': staff.vehicle_number or '',
            'active_status': staff.active_status,
        }

    def get_job_card_summary(self, obj):
        jc = getattr(obj, 'job_card', None)
        if not jc:
            return None
        vehicle = getattr(jc, 'vehicle', None)
        return {
            'id': str(jc.id),
            'status': jc.status,
            'vehicle': (
                {
                    'make': vehicle.make,
                    'model': vehicle.model,
                    'year': vehicle.year,
                    'license_plate': vehicle.license_plate,
                }
                if vehicle
                else None
            ),
        }

class SupplierB2BOrderSerializer(serializers.ModelSerializer):
    class Meta:
        model = SupplierB2BOrder
        fields = '__all__'

class VehicleSerializer(serializers.ModelSerializer):
    is_selected = serializers.SerializerMethodField()

    class Meta:
        model = Vehicle
        fields = '__all__'
        read_only_fields = ('owner',)

    def get_is_selected(self, obj):
        owner = getattr(obj, 'owner', None)
        if not owner:
            return False
        return getattr(owner, 'last_selected_vehicle_id', None) == obj.id


class VehiclePartReplacementSerializer(serializers.ModelSerializer):
    class Meta:
        model = VehiclePartReplacement
        fields = '__all__'
        read_only_fields = ('vehicle', 'created_at')


class VehicleObdScanLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = VehicleObdScanLog
        fields = '__all__'
        read_only_fields = ('vehicle', 'scanned_at')


class ObdDtcDefinitionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ObdDtcDefinition
        fields = (
            'id',
            'code',
            'manufacturer',
            'category',
            'is_generic',
            'title',
            'system',
            'severity',
            'description',
            'driver_advice',
            'part_search_queries',
            'category_slug',
        )

class JobServiceItemSerializer(serializers.ModelSerializer):
    service_name = serializers.CharField(source='service.service_type.name', read_only=True)
    class Meta:
        model = JobServiceItem
        fields = '__all__'

class JobCardSerializer(serializers.ModelSerializer):
    services = JobServiceItemSerializer(many=True, read_only=True)
    service_center_name = serializers.CharField(source='service_center.center_name', read_only=True)
    vehicle_details = VehicleSerializer(source='vehicle', read_only=True)
    class Meta:
        model = JobCard
        fields = '__all__'

class TransactionLedgerSerializer(serializers.ModelSerializer):
    class Meta:
        model = TransactionLedger
        fields = '__all__'
