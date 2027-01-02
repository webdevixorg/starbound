from django.db import models
from django.conf import settings
from django.db.models import F
import uuid
from decimal import Decimal

class ServiceType(models.Model):
    name = models.CharField(max_length=150, unique=True)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.name

class StaffProfile(models.Model):
    STAFF_TYPE_CHOICES = [
        ('delivery_agent', 'Delivery Agent'),
        ('operations_manager', 'Operations Manager'),
        ('customer_support', 'Customer Support'),
        ('warehouse_staff', 'Warehouse Staff'),
        ('admin_staff', 'Administrative Staff'),
    ]
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='staff_profile')
    full_name = models.CharField(max_length=255)
    staff_type = models.CharField(max_length=50, choices=STAFF_TYPE_CHOICES, default='delivery_agent')
    phone = models.CharField(max_length=20, blank=True)
    vehicle_number = models.CharField(max_length=50, blank=True)
    active_status = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.get_staff_type_display()}: {self.full_name}"

class SupplierProfile(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='supplier_profile')
    shop_name = models.CharField(max_length=255)
    contact_person = models.CharField(max_length=255)
    phone = models.CharField(max_length=20, blank=True)
    address = models.TextField(blank=True)
    bank_account_details = models.JSONField(default=dict, blank=True)

    def __str__(self):
        return f"Supplier: {self.shop_name}"

class ServiceCenterProfile(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='service_center_profile')
    center_name = models.CharField(max_length=255)
    contact_name = models.CharField(max_length=255)
    phone = models.CharField(max_length=20, blank=True)
    address = models.TextField(blank=True)
    city = models.CharField(max_length=100, blank=True)

    def __str__(self):
        return f"Service Center: {self.center_name}"

class ServiceCenterPricing(models.Model):
    service_center = models.ForeignKey(ServiceCenterProfile, on_delete=models.CASCADE, related_name='service_pricings')
    service_type = models.ForeignKey(ServiceType, on_delete=models.CASCADE, related_name='center_pricings')
    price = models.DecimalField(max_digits=10, decimal_places=2)
    is_active = models.BooleanField(default=True)

    class Meta:
        unique_together = ('service_center', 'service_type')

    def __str__(self):
        return f"{self.service_center.center_name} - {self.service_type.name}: ${self.price}"

class CustomerProfile(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='customer_profile')
    phone = models.CharField(max_length=20, blank=True)
    address = models.TextField(blank=True)
    last_selected_vehicle = models.ForeignKey(
        'Vehicle',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='+',
    )

    def __str__(self):
        return f"Customer: {self.user.username}"

class Vehicle(models.Model):
    owner = models.ForeignKey(CustomerProfile, on_delete=models.CASCADE, related_name='vehicles')
    make = models.CharField(max_length=50)       
    model = models.CharField(max_length=50)      
    year = models.IntegerField()
    license_plate = models.CharField(max_length=20, unique=True)
    vin_number = models.CharField(max_length=50, blank=True)
    last_service_date = models.DateField(null=True, blank=True)
    initial_mileage_km = models.PositiveIntegerField(null=True, blank=True)
    current_mileage_km = models.PositiveIntegerField(null=True, blank=True)
    mileage_updated_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"{self.make} {self.model} ({self.license_plate})"


class VehiclePartReplacement(models.Model):
    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, related_name='part_replacements')
    part_key = models.CharField(max_length=50)
    part_label = models.CharField(max_length=120)
    replaced_at_km = models.PositiveIntegerField()
    interval_km = models.PositiveIntegerField(default=5000)
    next_due_km = models.PositiveIntegerField()
    replaced_date = models.DateField()
    next_due_date = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-replaced_at_km', '-replaced_date', '-id']

    def __str__(self):
        return f"{self.part_label} @ {self.replaced_at_km} km ({self.vehicle.license_plate})"


class VehicleObdScanLog(models.Model):
    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, related_name='obd_scan_logs')
    adapter_name = models.CharField(max_length=120, blank=True)
    protocol = models.CharField(max_length=80, blank=True)
    mileage_km = models.PositiveIntegerField(null=True, blank=True)
    dtc_codes = models.JSONField(default=list, blank=True)
    live_data = models.JSONField(default=dict, blank=True)
    notes = models.TextField(blank=True)
    scanned_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-scanned_at', '-id']

    def __str__(self):
        return f"OBD Scan {self.vehicle.license_plate} ({self.scanned_at})"


class ObdDtcDefinition(models.Model):
    CATEGORY_CHOICES = [
        ('P', 'Powertrain'),
        ('C', 'Chassis'),
        ('B', 'Body'),
        ('U', 'Network'),
    ]
    SEVERITY_CHOICES = [
        ('critical', 'Critical'),
        ('warning', 'Warning'),
        ('info', 'Info'),
    ]

    code = models.CharField(max_length=12, db_index=True)
    manufacturer = models.CharField(max_length=40, default='GENERIC', db_index=True)
    category = models.CharField(max_length=1, choices=CATEGORY_CHOICES, db_index=True)
    is_generic = models.BooleanField(default=True, db_index=True)
    title = models.CharField(max_length=255)
    system = models.CharField(max_length=120, blank=True, default='', db_index=True)
    severity = models.CharField(max_length=16, choices=SEVERITY_CHOICES, default='warning', db_index=True)
    description = models.TextField(blank=True, default='')
    driver_advice = models.TextField(blank=True, default='')
    part_search_queries = models.JSONField(default=list, blank=True)
    category_slug = models.CharField(max_length=80, blank=True, default='')

    class Meta:
        unique_together = [('code', 'manufacturer')]
        indexes = [
            models.Index(fields=['code', 'is_generic']),
            models.Index(fields=['manufacturer', 'category']),
        ]
        ordering = ['code', '-is_generic', 'manufacturer']

    def __str__(self):
        return f"{self.code} ({self.manufacturer}) - {self.title}"


class ExpoPushToken(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='expo_push_tokens')
    token = models.CharField(max_length=255, unique=True)
    platform = models.CharField(max_length=20, blank=True, default='android')
    device_name = models.CharField(max_length=120, blank=True, default='')
    is_active = models.BooleanField(default=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.user.username} ({self.platform})"


class MaintenanceReminderLog(models.Model):
    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, related_name='reminder_logs')
    replacement = models.ForeignKey(
        VehiclePartReplacement,
        on_delete=models.CASCADE,
        related_name='reminder_logs',
        null=True,
        blank=True,
    )
    channel = models.CharField(max_length=24, default='expo_push')
    status = models.CharField(max_length=24, default='sent')
    message = models.TextField(blank=True, default='')
    sent_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-sent_at', '-id']

    def __str__(self):
        return f"Reminder {self.vehicle.license_plate} ({self.channel}: {self.status})"

class TechnicianProfile(models.Model):
    service_center = models.ForeignKey(ServiceCenterProfile, on_delete=models.CASCADE, related_name='technicians')
    full_name = models.CharField(max_length=255)
    specialty = models.CharField(max_length=100, blank=True) 
    is_available = models.BooleanField(default=True)

    def __str__(self):
        return f"Tech: {self.full_name} ({self.service_center.center_name})"

class JobCard(models.Model):
    STATUS_CHOICES = [
        ('scheduled', 'Scheduled'),
        ('inspection', 'Under Inspection'),
        ('estimating', 'Awaiting Approval'),
        ('in_progress', 'Work in Progress'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
    ]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    service_center = models.ForeignKey(ServiceCenterProfile, on_delete=models.CASCADE, related_name='job_cards')
    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, related_name='job_cards')
    assigned_technician = models.ForeignKey(TechnicianProfile, on_delete=models.SET_NULL, null=True, blank=True, related_name='assigned_jobs')
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='inspection')
    
    total_labor_cost = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    total_parts_cost = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    
    created_at = models.DateTimeField(auto_now_add=True)
    scheduled_for = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"Job #{str(self.id)[:8]} - {self.vehicle.license_plate}"

class JobServiceItem(models.Model):
    job_card = models.ForeignKey(JobCard, on_delete=models.CASCADE, related_name='services')
    service = models.ForeignKey(ServiceCenterPricing, on_delete=models.RESTRICT)
    mechanic_notes = models.TextField(blank=True)
    price_charged = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"{self.service.service_type.name} for Job #{str(self.job_card.id)[:8]}"

class SupplierInventory(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    supplier = models.ForeignKey(SupplierProfile, on_delete=models.CASCADE, related_name='inventory')
    product = models.ForeignKey('app.Product', on_delete=models.CASCADE, related_name='supplier_inventories', null=True, blank=True)
    sku = models.CharField(max_length=100)
    part_name = models.CharField(max_length=255)
    cost_price = models.DecimalField(max_digits=10, decimal_places=2)
    selling_price = models.DecimalField(max_digits=10, decimal_places=2)
    logivis_price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity_on_hand = models.IntegerField(default=0)
    quantity_reserved = models.IntegerField(default=0)

    class Meta:
        unique_together = ('supplier', 'sku')

    @property
    def available_for_sale(self):
        return self.quantity_on_hand - self.quantity_reserved

    def __str__(self):
        return f"{self.sku} - {self.part_name}"

class SupplierWalkinSale(models.Model):
    SALE_TYPE_CHOICES = [
        ('retail', 'Retail (POS)'),
        ('wholesale', 'Wholesale (POS)')
    ]
    supplier = models.ForeignKey(SupplierProfile, on_delete=models.CASCADE, related_name='walkin_sales')
    sale_type = models.CharField(max_length=20, choices=SALE_TYPE_CHOICES, default='retail')
    total_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    created_at = models.DateTimeField(auto_now_add=True)

class SupplierWalkinSaleItem(models.Model):
    sale = models.ForeignKey(SupplierWalkinSale, on_delete=models.CASCADE, related_name='items')
    inventory_item = models.ForeignKey(SupplierInventory, on_delete=models.RESTRICT)
    quantity = models.IntegerField()
    price_at_sale = models.DecimalField(max_digits=10, decimal_places=2)

class ServiceCenterRequest(models.Model):
    URGENCY_CHOICES = [
        ('standard', 'Standard'),
        ('urgent', 'Urgent')
    ]
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('assigned_to_staff', 'Assigned to Staff'),
        ('sourced', 'Sourced'),
        ('in_transit', 'In Transit'),
        ('delivered', 'Delivered'),
        ('cancelled', 'Cancelled')
    ]
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    service_center = models.ForeignKey(ServiceCenterProfile, on_delete=models.CASCADE, related_name='requests')
    job_card = models.ForeignKey(JobCard, on_delete=models.CASCADE, related_name='part_requests', null=True, blank=True)
    part_name = models.CharField(max_length=255)
    oem_or_sku = models.CharField(max_length=100, blank=True)
    quantity = models.IntegerField(default=1)
    urgency = models.CharField(max_length=20, choices=URGENCY_CHOICES, default='standard')
    vehicle_ref = models.CharField(max_length=100, blank=True)
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='pending')
    assigned_staff = models.ForeignKey(StaffProfile, on_delete=models.SET_NULL, null=True, blank=True, related_name='assigned_requests')
    
    # 3rd Party Delivery Details
    third_party_delivery = models.BooleanField(default=False)
    third_party_service_name = models.CharField(max_length=100, blank=True)
    third_party_tracking_id = models.CharField(max_length=100, blank=True)
    
    # Cancellation Details
    cancelled_by = models.CharField(max_length=255, blank=True, help_text="Who cancelled the request (e.g., 'Operations Manager - John', 'Supplier - ABC Parts')")
    cancellation_reason = models.TextField(blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)

class SupplierB2BOrder(models.Model):
    STATUS_CHOICES = [
        ('reserved', 'Reserved'),
        ('picked_up', 'Picked Up'),
        ('cancelled', 'Cancelled')
    ]
    PAYOUT_CHOICES = [
        ('unpaid', 'Unpaid'),
        ('paid', 'Paid')
    ]
    DELIVERY_CHOICES = [
        ('agent', 'Agent Request'),
        ('courier', 'Courier Service')
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    request = models.ForeignKey(ServiceCenterRequest, on_delete=models.CASCADE, related_name='b2b_orders')
    supplier = models.ForeignKey(SupplierProfile, on_delete=models.CASCADE, related_name='b2b_orders')
    inventory_item = models.ForeignKey(SupplierInventory, on_delete=models.RESTRICT)
    quantity = models.IntegerField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='reserved')
    payout_status = models.CharField(max_length=20, choices=PAYOUT_CHOICES, default='unpaid')
    delivery_method = models.CharField(max_length=20, choices=DELIVERY_CHOICES, default='courier')
    created_at = models.DateTimeField(auto_now_add=True)

class TransactionLedger(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    customer = models.ForeignKey(CustomerProfile, on_delete=models.CASCADE, related_name='transactions')
    payment_method = models.CharField(max_length=50, default='third_party_gateway')
    total_amount = models.DecimalField(max_digits=12, decimal_places=2)
    platform_commission = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    vendor_payout = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    
    # Can be linked to a JobCard or B2B Order in a real system
    reference_id = models.CharField(max_length=100, blank=True)
    description = models.CharField(max_length=255)
    
    status = models.CharField(max_length=20, default='completed')
    transaction_type = models.CharField(max_length=20, choices=[
        ('payment', 'Payment'),
        ('refund', 'Refund'),
        ('promo_credit', 'Promotional Credit')
    ], default='payment')
    
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if self.transaction_type == 'payment' and self.platform_commission == 0 and self.vendor_payout == 0:
            # Calculate simple 10% commission split
            self.platform_commission = self.total_amount * Decimal('0.10')
            self.vendor_payout = self.total_amount - self.platform_commission
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.transaction_type.capitalize()} - {self.total_amount} ({self.customer.user.username})"


def _generate_intake_public_token() -> str:
    import secrets
    return secrets.token_urlsafe(16)


class GarageVehicleIntake(models.Model):
    """
    Partner garage vehicle arrival check-in, condition photos, live bay progress,
    and customer-facing service photo/video clip timeline accessible via SMS link.
    """

    BAY_STATUS_CHOICES = [
        ('checked_in', 'Checked In'),
        ('in_bay', 'In Service Bay'),
        ('oil_and_filters', 'Oil & Filters'),
        ('inspection_qc', 'Inspection & QC'),
        ('ready_for_pickup', 'Ready for Pickup'),
        ('delivered', 'Delivered'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    public_token = models.CharField(
        max_length=48, unique=True, db_index=True, default=_generate_intake_public_token
    )
    service_center = models.ForeignKey(
        ServiceCenterProfile, on_delete=models.CASCADE, related_name='vehicle_intakes'
    )
    vehicle = models.ForeignKey(
        Vehicle, on_delete=models.SET_NULL, null=True, blank=True, related_name='garage_intakes'
    )
    license_plate = models.CharField(max_length=32, db_index=True)
    make = models.CharField(max_length=80)
    model = models.CharField(max_length=100)
    year = models.IntegerField(null=True, blank=True)
    odometer_km = models.IntegerField(null=True, blank=True)
    fuel_level = models.CharField(max_length=16, blank=True, default='1/2')
    customer_name = models.CharField(max_length=120, blank=True, default='')
    customer_phone = models.CharField(max_length=32, blank=True, default='')
    service_notes = models.TextField(blank=True, default='')
    bay_status = models.CharField(
        max_length=32, choices=BAY_STATUS_CHOICES, default='checked_in'
    )
    photos = models.JSONField(default=list, blank=True)
    workflow_events = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.license_plate} ({self.make} {self.model}) - {self.bay_status}"


class GaragePartnerInvoice(models.Model):
    """
    Tenant-isolated partner garage customer billing & invoicing.
    Strictly scoped to ServiceCenterProfile — never mixed into Logivis platform
    accounting journals or e-commerce order revenue.
    """

    PAYMENT_STATUS_CHOICES = [
        ('unpaid', 'Unpaid'),
        ('paid', 'Paid'),
    ]
    PAYMENT_METHOD_CHOICES = [
        ('cash', 'Cash'),
        ('card', 'Card'),
        ('lankaqr', 'LankaQR'),
        ('bank_transfer', 'Bank Transfer'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    invoice_number = models.CharField(max_length=40, unique=True, db_index=True)
    service_center = models.ForeignKey(
        ServiceCenterProfile, on_delete=models.CASCADE, related_name='garage_invoices'
    )
    intake = models.ForeignKey(
        GarageVehicleIntake, on_delete=models.SET_NULL, null=True, blank=True, related_name='invoices'
    )
    license_plate = models.CharField(max_length=32, db_index=True)
    vehicle_label = models.CharField(max_length=160, blank=True, default='')
    customer_name = models.CharField(max_length=120, blank=True, default='')
    customer_phone = models.CharField(max_length=32, blank=True, default='')
    items = models.JSONField(default=list, blank=True)
    labor_total = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    parts_total = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    discount_lkr = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    grand_total_lkr = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    payment_status = models.CharField(
        max_length=16, choices=PAYMENT_STATUS_CHOICES, default='unpaid'
    )
    payment_method = models.CharField(
        max_length=24, choices=PAYMENT_METHOD_CHOICES, default='cash'
    )
    notes = models.TextField(blank=True, default='')
    paid_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.invoice_number} ({self.service_center.center_name}) - Rs. {self.grand_total_lkr}"


class DiagnosticEscalation(models.Model):
    """
    Tenant-isolated DTC diagnostic escalation from a customer or partner garage
    to Logivis central technical advisory. Submitters only ever see their own
    escalations; only central staff/admins can view all and post advisory resolutions.
    """

    SOURCE_CHOICES = [
        ('customer', 'Customer'),
        ('partner_garage', 'Partner Garage'),
    ]
    STATUS_CHOICES = [
        ('open', 'Open — Awaiting Advisory'),
        ('advised', 'Advisory Sent'),
        ('resolved', 'Resolved'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    reference_code = models.CharField(max_length=32, unique=True, db_index=True)
    source_type = models.CharField(max_length=24, choices=SOURCE_CHOICES, default='customer')
    submitted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='diagnostic_escalations'
    )
    service_center = models.ForeignKey(
        ServiceCenterProfile, on_delete=models.SET_NULL, null=True, blank=True, related_name='diagnostic_escalations'
    )
    license_plate = models.CharField(max_length=32, blank=True, default='')
    vehicle_label = models.CharField(max_length=160, blank=True, default='')
    odometer_km = models.IntegerField(null=True, blank=True)
    contact_phone = models.CharField(max_length=32, blank=True, default='')
    dtc_codes = models.JSONField(default=list, blank=True)
    telemetry = models.JSONField(default=dict, blank=True)
    symptoms_note = models.TextField(blank=True, default='')
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default='open')
    advisor_response = models.TextField(blank=True, default='')
    recommended_parts = models.JSONField(default=list, blank=True)
    advised_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='advised_escalations'
    )
    advised_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.reference_code} ({self.source_type}) - {self.status}"



