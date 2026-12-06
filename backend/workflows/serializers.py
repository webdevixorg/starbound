from rest_framework import serializers
from django.db import transaction
from django.db.models import F
from .models import (
    SupplierInventory, SupplierWalkinSale, SupplierWalkinSaleItem,
    ServiceCenterRequest, SupplierB2BOrder, StaffProfile, SupplierProfile, ServiceCenterProfile,
    ServiceType, ServiceCenterPricing, Vehicle, JobCard, JobServiceItem, TransactionLedger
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

class StaffProfileSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    
    class Meta:
        model = StaffProfile
        fields = '__all__'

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

    class Meta:
        model = ServiceCenterRequest
        fields = '__all__'
        read_only_fields = ['service_center', 'status', 'assigned_staff']

class SupplierB2BOrderSerializer(serializers.ModelSerializer):
    class Meta:
        model = SupplierB2BOrder
        fields = '__all__'

class VehicleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Vehicle
        fields = '__all__'
        read_only_fields = ('owner',)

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
