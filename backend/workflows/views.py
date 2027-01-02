from rest_framework import viewsets, permissions, status
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.filters import SearchFilter
from django.shortcuts import get_object_or_404
from django.db import transaction
from django.db.models import Count, Q
from .models import (
    SupplierInventory, ServiceCenterRequest, SupplierB2BOrder, SupplierWalkinSale, ServiceType,
    ServiceCenterProfile, StaffProfile, Vehicle, VehiclePartReplacement, VehicleObdScanLog,
    ObdDtcDefinition, JobCard, TransactionLedger, GarageVehicleIntake, GaragePartnerInvoice
)
from .serializers import (
    SupplierInventorySerializer, WalkinSaleSerializer,
    ServiceCenterRequestSerializer, SupplierB2BOrderSerializer, ServiceTypeSerializer,
    ServiceCenterProfileSerializer, StaffProfileSerializer, VehicleSerializer,
    VehiclePartReplacementSerializer, VehicleObdScanLogSerializer,
    ObdDtcDefinitionSerializer,
    JobCardSerializer, TransactionLedgerSerializer,
    StaffCreateSerializer, StaffUpdateSerializer, StaffPasswordChangeSerializer, StaffUsernameUpdateSerializer,
    _split_full_name,
)

class IsSupplier(permissions.BasePermission):
    def has_permission(self, request, view):
        return hasattr(request.user, 'supplier_profile')

class IsServiceCenter(permissions.BasePermission):
    def has_permission(self, request, view):
        return hasattr(request.user, 'service_center_profile')

class IsStaffOrAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_staff or request.user.is_superuser or hasattr(request.user, 'staff_profile')


class ServiceTypeViewSet(viewsets.ModelViewSet):
    """
    API endpoint that allows Service Types to be viewed (authenticated/public) or edited (staff/admin only).
    """
    serializer_class = ServiceTypeSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_permissions(self):
        if self.action in ['list', 'retrieve', 'service_centers']:
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated(), IsStaffOrAdmin()]

    filter_backends = [SearchFilter]
    search_fields = ['name', 'description']

    def get_queryset(self):
        if self.request.user.is_staff or self.request.user.is_superuser or hasattr(self.request.user, 'staff_profile'):
            return ServiceType.objects.all().order_by('name')
        return ServiceType.objects.filter(is_active=True).order_by('name')

    @property
    def paginator(self):
        """Disable pagination if no_page is provided"""
        if hasattr(self, 'request') and self.request and self.request.query_params.get('no_page') == 'true':
            return None
        return super().paginator

    @action(detail=True, methods=['get'], url_path='service-centers')
    def service_centers(self, request, pk=None):
        from .models import ServiceCenterPricing
        from .serializers import ServiceCenterPricingSerializer
        
        service_type = self.get_object()
        pricings = ServiceCenterPricing.objects.filter(service_type=service_type, is_active=True).select_related('service_center')
        serializer = ServiceCenterPricingSerializer(pricings, many=True)
        return Response(serializer.data)

class SupplierViewSet(viewsets.ViewSet):
    permission_classes = [permissions.IsAuthenticated, IsSupplier]

    @action(detail=False, methods=['post'], url_path='walkin-sale')
    def walkin_sale(self, request):
        serializer = WalkinSaleSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            sale = serializer.save()
            return Response({'status': 'Sale recorded', 'total_amount': sale.total_amount}, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=['get', 'put', 'patch'], url_path='profile')
    def profile(self, request):
        supplier = request.user.supplier_profile
        if request.method in ['PUT', 'PATCH']:
            supplier.shop_name = request.data.get('shop_name', supplier.shop_name)
            supplier.contact_person = request.data.get('contact_person', supplier.contact_person)
            supplier.phone = request.data.get('phone', supplier.phone)
            supplier.address = request.data.get('address', supplier.address)
            if 'bank_account_details' in request.data:
                supplier.bank_account_details = request.data['bank_account_details']
            supplier.save()

        return Response({
            'shop_name': supplier.shop_name,
            'contact_person': supplier.contact_person,
            'phone': supplier.phone,
            'address': supplier.address,
            'bank_account_details': supplier.bank_account_details or {},
            'user_email': getattr(request.user, 'email', ''),
            'username': getattr(request.user, 'username', ''),
        })

    @action(detail=False, methods=['get', 'post'])
    def inventory(self, request):
        if request.method == 'POST':
            # Create a new inventory item linked to a product
            product_id = request.data.get('product_id')
            if not product_id:
                return Response({'error': 'product_id is required'}, status=status.HTTP_400_BAD_REQUEST)
                
            from django.apps import apps
            Product = apps.get_model('app', 'Product')
            product = get_object_or_404(Product, id=product_id)
            
            # Check if it already exists
            if SupplierInventory.objects.filter(supplier=request.user.supplier_profile, product=product).exists():
                return Response({'error': 'Product already in inventory'}, status=status.HTTP_400_BAD_REQUEST)
                
            inv = SupplierInventory.objects.create(
                supplier=request.user.supplier_profile,
                product=product,
                sku=product.sku,
                part_name=product.title,
                cost_price=request.data.get('cost_price', 0),
                selling_price=request.data.get('selling_price', product.price or 0),
                logivis_price=request.data.get('logivis_price', 0),
                quantity_on_hand=request.data.get('quantity_on_hand', 0)
            )
            serializer = SupplierInventorySerializer(inv)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
            
        inventory = SupplierInventory.objects.filter(supplier=request.user.supplier_profile)
        serializer = SupplierInventorySerializer(inventory, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['patch', 'delete'], url_path=r'inventory/(?P<inventory_id>[^/.]+)')
    def manage_inventory(self, request, inventory_id=None):
        inv = get_object_or_404(SupplierInventory, id=inventory_id, supplier=request.user.supplier_profile)
        if request.method == 'DELETE':
            inv.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
            
        # PATCH
        if 'quantity_on_hand' in request.data:
            inv.quantity_on_hand = request.data['quantity_on_hand']
        if 'selling_price' in request.data:
            inv.selling_price = request.data['selling_price']
        inv.save()
        
        serializer = SupplierInventorySerializer(inv)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def orders(self, request):
        supplier = request.user.supplier_profile
        
        # B2B Orders
        b2b_orders = SupplierB2BOrder.objects.filter(supplier=supplier).select_related('request', 'inventory_item')
        b2b_data = []
        for order in b2b_orders:
            unit_price = getattr(order.inventory_item, 'selling_price', None)
            computed_total = (unit_price * order.quantity) if unit_price is not None else None
            b2b_data.append({
                'id': str(order.id),
                'order_type': 'logivis_b2b',
                'created_at': order.created_at.isoformat() if order.created_at else None,
                'quantity': order.quantity,
                'status': order.status,
                'payout_status': order.payout_status,
                'total_amount': str(computed_total) if computed_total is not None else None,
                'label': 'Logivis B2B'
            })
            
        # Walk-in Sales (POS)
        pos_sales = SupplierWalkinSale.objects.filter(supplier=supplier).prefetch_related('items')
        pos_data = []
        for sale in pos_sales:
            total_qty = sum(item.quantity for item in sale.items.all())
            pos_data.append({
                'id': str(sale.id),
                'order_type': 'pos_walkin',
                'created_at': sale.created_at.isoformat() if sale.created_at else None,
                'quantity': total_qty,
                'status': 'completed',
                'payout_status': 'paid',
                'total_amount': str(sale.total_amount) if sale.total_amount is not None else None,
                'label': 'POS Walk-In'
            })
            
        combined_orders = b2b_data + pos_data
        combined_orders.sort(key=lambda x: str(x['created_at'] or ''), reverse=True)
        
        return Response(combined_orders)

    @action(detail=False, methods=['post'], url_path=r'orders/(?P<order_id>[^/.]+)/request-payout')
    def request_payout(self, request, order_id=None):
        supplier = request.user.supplier_profile
        order = get_object_or_404(SupplierB2BOrder, id=order_id, supplier=supplier)
        if order.payout_status == 'paid':
            return Response({'status': 'already_paid', 'payout_status': 'paid', 'id': str(order.id)})
        order.payout_status = 'paid'
        order.save(update_fields=['payout_status'])
        return Response({'status': 'settled', 'payout_status': order.payout_status, 'id': str(order.id)})

    @action(detail=False, methods=['get'], url_path='order-requests')
    def order_requests(self, request):
        supplier = request.user.supplier_profile
        
        # Find pending requests where the supplier has the SKU in their inventory and enough quantity
        # This gives them an "equal chance" to claim orders they can fulfill.
        # (In a future update, this can be filtered/sorted by distance to the service center)
        
        supplier_inventory = SupplierInventory.objects.filter(
            supplier=supplier, quantity_on_hand__gt=0
        )
        skus = [sku for sku in supplier_inventory.values_list('sku', flat=True) if sku]
        part_names = [name for name in supplier_inventory.values_list('part_name', flat=True) if name]
        
        from django.db.models import Q
        pending_requests = ServiceCenterRequest.objects.filter(
            Q(status='pending') & (Q(oem_or_sku__in=skus) | Q(part_name__in=part_names))
        ).select_related('service_center')
        
        serializer = ServiceCenterRequestSerializer(pending_requests, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['post'], url_path=r'claim-request/(?P<pk>[^/.]+)')
    def claim_request(self, request, pk=None):
        supplier = request.user.supplier_profile
        service_request = get_object_or_404(ServiceCenterRequest, pk=pk, status='pending')
        
        delivery_method = request.data.get('delivery_method', 'courier')
        
        # Find the inventory item to fulfill this
        from django.db.models import Q
        inventory_item = SupplierInventory.objects.filter(
            Q(supplier=supplier) & 
            (Q(sku=service_request.oem_or_sku) | Q(part_name=service_request.part_name))

        ).first()
        
        if not inventory_item or inventory_item.available_for_sale < service_request.quantity:
            return Response({'error': 'Insufficient inventory to claim this request'}, status=status.HTTP_400_BAD_REQUEST)
        
        with transaction.atomic():
            # Update request status to sourced
            service_request.status = 'sourced'
            service_request.save()
            
            # Create B2B order
            b2b_order = SupplierB2BOrder.objects.create(
                request=service_request,
                supplier=supplier,
                inventory_item=inventory_item,
                quantity=service_request.quantity,
                status='reserved',
                payout_status='unpaid',
                delivery_method=delivery_method
            )
            
            # Reserve quantity in inventory
            inventory_item.quantity_reserved += service_request.quantity
            inventory_item.save()
            
        return Response({'status': 'Request claimed successfully', 'order_id': b2b_order.id}, status=status.HTTP_201_CREATED)


class ServiceCenterRequestViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.IsAuthenticated, IsServiceCenter]
    serializer_class = ServiceCenterRequestSerializer

    def get_queryset(self):
        profile = getattr(self.request.user, 'service_center_profile', None)
        return ServiceCenterRequest.objects.filter(service_center=profile)

    def perform_create(self, serializer):
        profile = getattr(self.request.user, 'service_center_profile', None)
        serializer.save(service_center=profile)

    @action(detail=False, methods=['get', 'put', 'patch'], url_path='profile')
    def profile(self, request):
        sc = getattr(request.user, 'service_center_profile', None)
        if not sc:
            return Response({'error': 'Service center profile not found'}, status=status.HTTP_404_NOT_FOUND)
            
        if request.method in ['PUT', 'PATCH']:
            sc.center_name = request.data.get('center_name', sc.center_name)
            sc.contact_name = request.data.get('contact_name', sc.contact_name)
            sc.phone = request.data.get('phone', sc.phone)
            sc.address = request.data.get('address', sc.address)
            sc.city = request.data.get('city', sc.city)
            sc.save()

        return Response({
            'center_name': sc.center_name,
            'contact_name': sc.contact_name,
            'phone': sc.phone,
            'address': sc.address,
            'city': sc.city,
            'user_email': getattr(request.user, 'email', ''),
            'username': getattr(request.user, 'username', '')
        })

    @action(detail=False, methods=['get'], url_path='job-cards')
    def job_cards(self, request):
        sc = getattr(request.user, 'service_center_profile', None)
        if not sc:
            return Response([], status=status.HTTP_200_OK)
        qs = (
            JobCard.objects.filter(service_center=sc)
            .select_related('vehicle', 'vehicle__customer', 'assigned_technician')
            .prefetch_related('services__service__service_type', 'part_requests')
            .order_by('-created_at')
        )
        serializer = JobCardSerializer(qs, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get', 'patch'], url_path=r'job-cards/(?P<job_id>[^/.]+)')
    def job_card_detail(self, request, job_id=None):
        from django.utils import timezone
        sc = getattr(request.user, 'service_center_profile', None)
        job = get_object_or_404(
            JobCard.objects.select_related('vehicle', 'vehicle__customer', 'assigned_technician')
            .prefetch_related('services__service__service_type', 'part_requests'),
            id=job_id,
            service_center=sc,
        )
        if request.method == 'PATCH':
            new_status = request.data.get('status')
            valid_statuses = {choice[0] for choice in JobCard.STATUS_CHOICES}
            if new_status in valid_statuses:
                job.status = new_status
                if new_status == 'completed' and not job.completed_at:
                    job.completed_at = timezone.now()
            if 'total_labor_cost' in request.data:
                job.total_labor_cost = request.data['total_labor_cost']
            if 'total_parts_cost' in request.data:
                job.total_parts_cost = request.data['total_parts_cost']
            job.save()
            notes = (request.data.get('mechanic_notes') or '').strip()
            if notes:
                first_service = job.services.first()
                if first_service:
                    first_service.mechanic_notes = notes
                    first_service.save(update_fields=['mechanic_notes'])
        serializer = JobCardSerializer(job)
        return Response(serializer.data)

    @action(detail=False, methods=['post'], url_path='upload-media')
    def upload_media(self, request):
        from .garage_intake_service import save_garage_media_file

        uploaded = request.FILES.get('file')
        if not uploaded:
            return Response({'detail': 'Provide a photo or video file in the "file" field.'}, status=status.HTTP_400_BAD_REQUEST)
        result = save_garage_media_file(uploaded, request)
        return Response(result, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['get', 'post'], url_path='intakes')
    def intakes(self, request):
        from .garage_intake_service import (
            dispatch_garage_sms_link,
            ensure_garage_intake_table,
            get_public_tracking_url,
            match_and_sync_customer_vehicle,
            serialize_garage_intake,
        )

        ensure_garage_intake_table()
        sc = getattr(request.user, 'service_center_profile', None)
        if not sc:
            return Response({'detail': 'Service center profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        if request.method == 'GET':
            qs = GarageVehicleIntake.objects.filter(service_center=sc).select_related('service_center', 'vehicle')
            bay_status = (request.query_params.get('status') or '').strip()
            if bay_status and bay_status != 'all':
                qs = qs.filter(bay_status=bay_status)
            q = (request.query_params.get('q') or '').strip()
            if q:
                qs = qs.filter(
                    Q(license_plate__icontains=q)
                    | Q(make__icontains=q)
                    | Q(model__icontains=q)
                    | Q(customer_name__icontains=q)
                    | Q(customer_phone__icontains=q)
                )
            return Response([serialize_garage_intake(i) for i in qs[:100]])

        data = request.data if isinstance(request.data, dict) else {}
        plate = str(data.get('license_plate') or '').strip().upper()
        make = str(data.get('make') or '').strip()
        model_name = str(data.get('model') or '').strip()
        if not plate or not make or not model_name:
            return Response(
                {'detail': 'license_plate, make, and model are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        raw_year = data.get('year')
        year_val = int(raw_year) if str(raw_year or '').strip().isdigit() else None
        raw_odo = data.get('odometer_km')
        odo_val = int(raw_odo) if str(raw_odo or '').strip().isdigit() else None
        photos = data.get('photos') if isinstance(data.get('photos'), list) else []
        customer_phone = str(data.get('customer_phone') or '').strip()
        customer_name = str(data.get('customer_name') or '').strip()

        matched_vehicle = match_and_sync_customer_vehicle(plate, odo_val)

        intake = GarageVehicleIntake.objects.create(
            service_center=sc,
            vehicle=matched_vehicle,
            license_plate=plate,
            make=make,
            model=model_name,
            year=year_val,
            odometer_km=odo_val,
            fuel_level=str(data.get('fuel_level') or '1/2').strip()[:16],
            customer_name=customer_name[:120],
            customer_phone=customer_phone[:32],
            service_notes=str(data.get('service_notes') or '').strip(),
            bay_status='checked_in',
            photos=photos,
            workflow_events=[],
        )

        if customer_phone:
            tracking_url = get_public_tracking_url(intake.public_token)
            sms_text = (
                f"Logivis Garage ({sc.center_name}): Your {plate} ({make} {model_name}) is checked in"
                + (f" at {odo_val:,} km" if odo_val else "")
                + f". Track live arrival photos & service video clips: {tracking_url}"
            )
            dispatch_garage_sms_link(customer_phone, sms_text)

        return Response(serialize_garage_intake(intake), status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['get', 'patch'], url_path=r'intakes/(?P<intake_id>[^/.]+)')
    def intake_detail(self, request, intake_id=None):
        from .garage_intake_service import (
            ensure_garage_intake_table,
            match_and_sync_customer_vehicle,
            serialize_garage_intake,
        )

        ensure_garage_intake_table()
        sc = getattr(request.user, 'service_center_profile', None)
        intake = get_object_or_404(
            GarageVehicleIntake.objects.select_related('service_center', 'vehicle'),
            id=intake_id,
            service_center=sc,
        )
        if request.method == 'PATCH':
            data = request.data if isinstance(request.data, dict) else {}
            valid_stages = {c[0] for c in GarageVehicleIntake.BAY_STATUS_CHOICES}
            if data.get('bay_status') in valid_stages:
                intake.bay_status = data['bay_status']
            if 'odometer_km' in data and str(data.get('odometer_km') or '').strip().isdigit():
                intake.odometer_km = int(data['odometer_km'])
                match_and_sync_customer_vehicle(intake.license_plate, intake.odometer_km)
            if 'service_notes' in data and data['service_notes'] is not None:
                intake.service_notes = str(data['service_notes']).strip()
            if isinstance(data.get('photos'), list):
                intake.photos = data['photos']
            intake.save()
        return Response(serialize_garage_intake(intake))

    @action(detail=False, methods=['post'], url_path=r'intakes/(?P<intake_id>[^/.]+)/updates')
    def intake_updates(self, request, intake_id=None):
        import uuid as _uuid
        from django.utils import timezone
        from .garage_intake_service import (
            dispatch_garage_sms_link,
            ensure_garage_intake_table,
            get_public_tracking_url,
            maybe_log_vehicle_part_replacement,
            serialize_garage_intake,
        )

        ensure_garage_intake_table()
        sc = getattr(request.user, 'service_center_profile', None)
        intake = get_object_or_404(
            GarageVehicleIntake.objects.select_related('service_center', 'vehicle'),
            id=intake_id,
            service_center=sc,
        )
        data = request.data if isinstance(request.data, dict) else {}
        stage = str(data.get('stage') or intake.bay_status or 'in_bay').strip()
        valid_stages = {c[0] for c in GarageVehicleIntake.BAY_STATUS_CHOICES}
        if stage not in valid_stages:
            stage = intake.bay_status or 'in_bay'

        title = str(data.get('title') or 'Service Bay Update').strip()
        note = str(data.get('note') or '').strip()
        media_url = str(data.get('media_url') or '').strip()
        media_type = str(data.get('media_type') or '').strip()
        if media_url and media_type not in ('image', 'video'):
            media_type = 'video' if any(media_url.lower().endswith(ext) for ext in ('.mp4', '.mov', '.m4v', '.3gp', '.webm')) else 'image'

        customer_notified = False
        if intake.customer_phone:
            tracking_url = get_public_tracking_url(intake.public_token)
            media_hint = ' Watch video clip & photos:' if media_type == 'video' else ' View live update & photos:'
            sms_text = (
                f"Logivis Service ({intake.license_plate}): {title}."
                + (f" {note[:100]}" if note else "")
                + f"{media_hint} {tracking_url}"
            )
            dispatch_res = dispatch_garage_sms_link(intake.customer_phone, sms_text)
            customer_notified = bool(
                (isinstance(dispatch_res.get('sms'), dict) and not dispatch_res['sms'].get('skipped'))
                or dispatch_res.get('whatsapp')
            )

        event_entry = {
            'id': str(_uuid.uuid4()),
            'stage': stage,
            'title': title,
            'note': note,
            'media_url': media_url,
            'media_type': media_type,
            'created_at': timezone.now().isoformat(),
            'customer_notified': customer_notified,
        }
        events = list(intake.workflow_events or [])
        events.insert(0, event_entry)
        intake.workflow_events = events
        intake.bay_status = stage
        intake.save(update_fields=['workflow_events', 'bay_status', 'updated_at'])

        maybe_log_vehicle_part_replacement(intake, stage, title, note)
        return Response(serialize_garage_intake(intake), status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='jobs')
    def jobs(self, request):
        sc = getattr(request.user, 'service_center_profile', None)
        if not sc:
            return Response([], status=status.HTTP_200_OK)
        qs = (
            JobCard.objects.filter(service_center=sc)
            .select_related('vehicle', 'vehicle__customer', 'vehicle__customer__user')
            .prefetch_related('services__service__service_type')
            .order_by('-created_at')
        )
        out = []
        for j in qs[:50]:
            v = j.vehicle
            cust = getattr(v, 'customer', None)
            user = getattr(cust, 'user', None)
            out.append({
                'id': str(j.id),
                'job_ref': f"JOB-{str(j.id)[:8].upper()}",
                'status': j.status,
                'vehicle_label': f"{v.year} {v.make} {v.model}".strip() if v else 'Vehicle',
                'license_plate': v.license_plate if v else '',
                'customer_name': (f"{user.first_name} {user.last_name}".strip() or user.username) if user else '',
                'customer_phone': getattr(cust, 'phone', '') or '',
                'total_labor_cost': float(j.total_labor_cost or 0),
                'scheduled_for': j.scheduled_for.isoformat() if j.scheduled_for else None,
                'created_at': j.created_at.isoformat() if j.created_at else None,
                'services': [
                    {
                        'service_name': s.service.service_type.name,
                        'notes': s.mechanic_notes,
                        'price_lkr': float(s.price_charged or 0),
                    }
                    for s in j.services.all()
                ],
            })
        return Response(out)

    @action(detail=False, methods=['get', 'post'], url_path='invoices')
    def invoices(self, request):
        import secrets as _secrets
        from decimal import Decimal
        from django.utils import timezone
        from .garage_intake_service import (
            dispatch_garage_sms_link,
            ensure_garage_intake_table,
            ensure_garage_invoice_table,
            get_public_tracking_url,
            normalize_invoice_items,
            serialize_garage_invoice,
        )

        ensure_garage_intake_table()
        ensure_garage_invoice_table()
        sc = getattr(request.user, 'service_center_profile', None)
        if not sc:
            return Response({'detail': 'Service center profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        if request.method == 'GET':
            qs = GaragePartnerInvoice.objects.filter(service_center=sc).select_related('service_center', 'intake')
            pay_status = (request.query_params.get('status') or '').strip().lower()
            if pay_status in ('paid', 'unpaid'):
                qs = qs.filter(payment_status=pay_status)
            rows = list(qs[:100])
            all_rows = list(GaragePartnerInvoice.objects.filter(service_center=sc).only('grand_total_lkr', 'payment_status'))
            total_billed = sum(float(r.grand_total_lkr or 0) for r in all_rows)
            total_collected = sum(float(r.grand_total_lkr or 0) for r in all_rows if r.payment_status == 'paid')
            total_unpaid = sum(float(r.grand_total_lkr or 0) for r in all_rows if r.payment_status != 'paid')
            return Response({
                'summary': {
                    'invoice_count': len(all_rows),
                    'total_billed_lkr': round(total_billed, 2),
                    'total_collected_lkr': round(total_collected, 2),
                    'total_unpaid_lkr': round(total_unpaid, 2),
                },
                'invoices': [serialize_garage_invoice(r) for r in rows],
            })

        data = request.data if isinstance(request.data, dict) else {}
        plate = str(data.get('license_plate') or '').strip().upper()
        if not plate:
            return Response({'detail': 'license_plate is required.'}, status=status.HTTP_400_BAD_REQUEST)

        items, labor_total, parts_total = normalize_invoice_items(data.get('items'))
        if not items:
            return Response({'detail': 'Add at least one labor or part line item.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            discount = max(Decimal('0.00'), Decimal(str(data.get('discount_lkr') or '0')).quantize(Decimal('0.01')))
        except Exception:
            discount = Decimal('0.00')

        grand_total = max(Decimal('0.00'), (labor_total + parts_total - discount).quantize(Decimal('0.01')))
        payment_status = str(data.get('payment_status') or 'unpaid').strip().lower()
        if payment_status not in ('unpaid', 'paid'):
            payment_status = 'unpaid'
        payment_method = str(data.get('payment_method') or 'cash').strip().lower()
        if payment_method not in ('cash', 'card', 'lankaqr', 'bank_transfer'):
            payment_method = 'cash'

        intake_obj = None
        raw_intake_id = str(data.get('intake_id') or '').strip()
        if raw_intake_id:
            intake_obj = GarageVehicleIntake.objects.filter(id=raw_intake_id, service_center=sc).first()

        inv_number = f"GRG-{timezone.now().strftime('%Y%m%d')}-{_secrets.token_hex(2).upper()}"
        inv = GaragePartnerInvoice.objects.create(
            invoice_number=inv_number,
            service_center=sc,
            intake=intake_obj,
            license_plate=plate,
            vehicle_label=str(data.get('vehicle_label') or '').strip()[:160],
            customer_name=str(data.get('customer_name') or '').strip()[:120],
            customer_phone=str(data.get('customer_phone') or '').strip()[:32],
            items=items,
            labor_total=labor_total,
            parts_total=parts_total,
            discount_lkr=discount,
            grand_total_lkr=grand_total,
            payment_status=payment_status,
            payment_method=payment_method,
            notes=str(data.get('notes') or '').strip(),
            paid_at=timezone.now() if payment_status == 'paid' else None,
        )

        if inv.customer_phone and bool(data.get('notify_customer', True)):
            link_part = (
                f" View service details: {get_public_tracking_url(intake_obj.public_token)}"
                if intake_obj
                else ""
            )
            sms_text = (
                f"{sc.center_name} Invoice {inv.invoice_number} ({plate}): "
                f"Total Rs. {float(grand_total):,.2f} ({payment_status.upper()}).{link_part}"
            )
            dispatch_garage_sms_link(inv.customer_phone, sms_text)

        return Response(serialize_garage_invoice(inv), status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['get', 'patch'], url_path=r'invoices/(?P<invoice_id>[^/.]+)')
    def invoice_detail(self, request, invoice_id=None):
        from django.utils import timezone
        from .garage_intake_service import ensure_garage_invoice_table, serialize_garage_invoice

        ensure_garage_invoice_table()
        sc = getattr(request.user, 'service_center_profile', None)
        inv = get_object_or_404(
            GaragePartnerInvoice.objects.select_related('service_center', 'intake'),
            id=invoice_id,
            service_center=sc,
        )
        if request.method == 'PATCH':
            data = request.data if isinstance(request.data, dict) else {}
            new_status = str(data.get('payment_status') or '').strip().lower()
            if new_status in ('unpaid', 'paid'):
                inv.payment_status = new_status
                inv.paid_at = timezone.now() if new_status == 'paid' else None
            new_method = str(data.get('payment_method') or '').strip().lower()
            if new_method in ('cash', 'card', 'lankaqr', 'bank_transfer'):
                inv.payment_method = new_method
            if 'notes' in data and data['notes'] is not None:
                inv.notes = str(data['notes']).strip()
            inv.save()
        return Response(serialize_garage_invoice(inv))

    @action(detail=True, methods=['post'], url_path='cancel')
    def cancel_request(self, request, pk=None):
        service_request = self.get_object()
        
        if service_request.status not in ['pending', 'sourced']:
            return Response({'error': 'Cannot cancel request in this status'}, status=status.HTTP_400_BAD_REQUEST)
            
        with transaction.atomic():
            if service_request.status == 'sourced':
                b2b_order = SupplierB2BOrder.objects.filter(request=service_request).first()
                if b2b_order:
                    b2b_order.status = 'cancelled'
                    b2b_order.save()
                    
                    inventory_item = b2b_order.inventory_item
                    inventory_item.quantity_reserved -= b2b_order.quantity
                    if inventory_item.quantity_reserved < 0:
                        inventory_item.quantity_reserved = 0
                    inventory_item.save()
            
            service_request.status = 'cancelled'
            service_request.save()
            
        return Response({'status': 'Request cancelled successfully'})


from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone


def _dispatch_request_queryset():
    return (
        ServiceCenterRequest.objects.select_related(
            'service_center',
            'assigned_staff',
            'job_card',
            'job_card__vehicle',
        )
        .prefetch_related(
            'b2b_orders__supplier',
            'b2b_orders__inventory_item',
        )
    )


def _is_ops_or_superuser(user) -> bool:
    if getattr(user, 'is_superuser', False):
        return True
    staff_profile = getattr(user, 'staff_profile', None)
    return bool(staff_profile and staff_profile.staff_type == 'operations_manager')


class StaffDispatchViewSet(viewsets.ViewSet):
    permission_classes = [permissions.IsAuthenticated, IsStaffOrAdmin]

    @action(detail=True, methods=['patch'], url_path='assign')
    def assign(self, request, pk=None):
        staff_profile = getattr(request.user, 'staff_profile', None)
        if not staff_profile:
            return Response(
                {'error': 'You must have an active staff profile to claim delivery runs.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        with transaction.atomic():
            try:
                req = get_object_or_404(
                    ServiceCenterRequest.objects.select_for_update(),
                    pk=pk,
                )
            except DjangoValidationError:
                return Response({'error': 'Invalid request ID format'}, status=status.HTTP_400_BAD_REQUEST)

            if req.third_party_delivery:
                return Response(
                    {'error': 'This request is assigned to a 3rd-party courier.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if req.assigned_staff_id is not None:
                return Response(
                    {'error': 'This delivery run has already been claimed.'},
                    status=status.HTTP_409_CONFLICT,
                )
            if req.status not in ('pending', 'sourced'):
                return Response(
                    {'error': f'Cannot claim a request in "{req.status}" status.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            req.status = 'assigned_to_staff'
            req.assigned_staff = staff_profile
            req.save(update_fields=['status', 'assigned_staff'])

        enriched = _dispatch_request_queryset().get(pk=req.pk)
        return Response({
            'status': 'Assigned',
            'run': ServiceCenterRequestSerializer(enriched).data,
        })

    @action(detail=True, methods=['patch'], url_path='unassign')
    def unassign(self, request, pk=None):
        staff_profile = getattr(request.user, 'staff_profile', None)
        with transaction.atomic():
            try:
                req = get_object_or_404(
                    ServiceCenterRequest.objects.select_for_update(),
                    pk=pk,
                )
            except DjangoValidationError:
                return Response({'error': 'Invalid request ID format'}, status=status.HTTP_400_BAD_REQUEST)

            is_owner = staff_profile is not None and req.assigned_staff_id == staff_profile.id
            if not (is_owner or _is_ops_or_superuser(request.user)):
                return Response(
                    {'error': 'You can only release delivery runs assigned to you.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if req.status != 'assigned_to_staff':
                return Response(
                    {'error': 'Only runs awaiting pickup can be released back to the queue.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            has_active_b2b = req.b2b_orders.exclude(status='cancelled').exists()
            req.assigned_staff = None
            req.status = 'sourced' if has_active_b2b else 'pending'
            req.save(update_fields=['assigned_staff', 'status'])

        enriched = _dispatch_request_queryset().get(pk=req.pk)
        return Response({
            'status': 'Unassigned',
            'run': ServiceCenterRequestSerializer(enriched).data,
        })

    @action(detail=True, methods=['patch'], url_path='pickup')
    def pickup(self, request, pk=None):
        staff_profile = getattr(request.user, 'staff_profile', None)
        with transaction.atomic():
            try:
                req = get_object_or_404(
                    ServiceCenterRequest.objects.select_for_update(),
                    pk=pk,
                )
            except DjangoValidationError:
                return Response({'error': 'Invalid request ID format'}, status=status.HTTP_400_BAD_REQUEST)

            is_owner = staff_profile is not None and req.assigned_staff_id == staff_profile.id
            if not (is_owner or _is_ops_or_superuser(request.user)):
                return Response(
                    {'error': 'You can only mark your own assigned delivery runs as picked up.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if req.status != 'assigned_to_staff':
                return Response(
                    {'error': f'Cannot mark pickup from "{req.status}" status.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            req.status = 'in_transit'
            req.save(update_fields=['status'])

            # Update non-cancelled supplier B2B orders to picked_up
            req.b2b_orders.exclude(status='cancelled').update(status='picked_up')

        enriched = _dispatch_request_queryset().get(pk=req.pk)
        return Response({
            'status': 'Picked up',
            'run': ServiceCenterRequestSerializer(enriched).data,
        })

    @action(detail=True, methods=['patch'], url_path='deliver')
    def deliver(self, request, pk=None):
        staff_profile = getattr(request.user, 'staff_profile', None)
        with transaction.atomic():
            try:
                req = get_object_or_404(
                    ServiceCenterRequest.objects.select_for_update(),
                    pk=pk,
                )
            except DjangoValidationError:
                return Response({'error': 'Invalid request ID format'}, status=status.HTTP_400_BAD_REQUEST)

            is_owner = staff_profile is not None and req.assigned_staff_id == staff_profile.id
            if not (is_owner or _is_ops_or_superuser(request.user)):
                return Response(
                    {'error': 'You can only mark your own assigned delivery runs as delivered.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if req.status != 'in_transit':
                return Response(
                    {'error': 'Package must be marked picked up (in transit) before marking delivered.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            req.status = 'delivered'
            req.save(update_fields=['status'])

        enriched = _dispatch_request_queryset().get(pk=req.pk)
        return Response({
            'status': 'Delivered',
            'run': ServiceCenterRequestSerializer(enriched).data,
        })

    @action(detail=False, methods=['get'], url_path='queue')
    def queue(self, request):
        staff_profile = getattr(request.user, 'staff_profile', None)

        if staff_profile:
            runs = (
                _dispatch_request_queryset()
                .filter(
                    (Q(assigned_staff=staff_profile) & ~Q(status='cancelled'))
                    | (
                        Q(status__in=['pending', 'sourced'])
                        & Q(assigned_staff__isnull=True)
                        & Q(third_party_delivery=False)
                    )
                )
                .order_by('-created_at')
            )
        elif request.user.is_staff or request.user.is_superuser:
            runs = (
                _dispatch_request_queryset()
                .filter(status__in=['pending', 'sourced', 'assigned_to_staff', 'in_transit', 'delivered'])
                .order_by('-created_at')
            )
        else:
            return Response({'error': 'You must be a staff member to view queue'}, status=status.HTTP_403_FORBIDDEN)

        serializer = ServiceCenterRequestSerializer(runs, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'], url_path='agent-summary')
    def agent_summary(self, request):
        staff_profile = getattr(request.user, 'staff_profile', None)
        if not staff_profile and not (request.user.is_staff or request.user.is_superuser):
            return Response({'error': 'You must be a staff member to view dispatch summary'}, status=status.HTTP_403_FORBIDDEN)

        now = timezone.now()
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

        available_qs = ServiceCenterRequest.objects.filter(
            status__in=['pending', 'sourced'],
            assigned_staff__isnull=True,
            third_party_delivery=False,
        )

        if staff_profile:
            my_qs = ServiceCenterRequest.objects.filter(assigned_staff=staff_profile)
        else:
            my_qs = ServiceCenterRequest.objects.filter(assigned_staff__isnull=False)

        stats = {
            'assigned_pending_pickup': my_qs.filter(status='assigned_to_staff').count(),
            'in_transit': my_qs.filter(status='in_transit').count(),
            'available_to_claim': available_qs.count(),
            'delivered_today': my_qs.filter(status='delivered', created_at__gte=today_start).count(),
            'delivered_total': my_qs.filter(status='delivered').count(),
            'urgent_active': (
                my_qs.filter(status__in=['assigned_to_staff', 'in_transit'], urgency='urgent').count()
                + available_qs.filter(urgency='urgent').count()
            ),
        }

        return Response({
            'profile': StaffProfileSerializer(staff_profile).data if staff_profile else None,
            'stats': stats,
            'server_time': now.isoformat(),
        })

    @action(detail=False, methods=['get', 'patch'], url_path='profile')
    def profile(self, request):
        staff_profile = getattr(request.user, 'staff_profile', None)
        if not staff_profile:
            return Response({'error': 'No staff profile found'}, status=status.HTTP_404_NOT_FOUND)

        if request.method == 'GET':
            serializer = StaffProfileSerializer(staff_profile)
            return Response(serializer.data)

        elif request.method == 'PATCH':
            # Restrict self-service edits to safe profile fields (prevent staff_type escalation)
            allowed_fields = {'full_name', 'phone', 'vehicle_number', 'active_status'}
            filtered_data = {
                k: v for k, v in (request.data or {}).items() if k in allowed_fields
            }
            serializer = StaffProfileSerializer(staff_profile, data=filtered_data, partial=True)
            if serializer.is_valid():
                serializer.save()
                return Response(serializer.data)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=['get'], url_path='ops-overview')
    def ops_overview(self, request):
        staff_profile = getattr(request.user, 'staff_profile', None)
        if not request.user.is_superuser and (not staff_profile or staff_profile.staff_type != 'operations_manager'):
            return Response({'error': 'Only operations managers can view this.'}, status=status.HTTP_403_FORBIDDEN)

        requests_qs = _dispatch_request_queryset().order_by('-created_at')
        agents_qs = StaffProfile.objects.filter(staff_type='delivery_agent', active_status=True).order_by('full_name')

        req_serializer = ServiceCenterRequestSerializer(requests_qs, many=True)
        agent_serializer = StaffProfileSerializer(agents_qs, many=True)

        return Response({
            'requests': req_serializer.data,
            'agents': agent_serializer.data
        })

    @action(detail=False, methods=['get'], url_path='ops-reporting')
    def ops_reporting(self, request):
        staff_profile = getattr(request.user, 'staff_profile', None)
        if not request.user.is_superuser and (not staff_profile or staff_profile.staff_type != 'operations_manager'):
            return Response({'error': 'Only operations managers can view this.'}, status=status.HTTP_403_FORBIDDEN)
        
        from django.db.models import Count
        from django.utils import timezone
        from datetime import timedelta
        
        # General stats
        total_requests = ServiceCenterRequest.objects.count()
        pending_requests = ServiceCenterRequest.objects.filter(status='pending').count()
        in_transit_requests = ServiceCenterRequest.objects.filter(status='in_transit').count()
        delivered_requests = ServiceCenterRequest.objects.filter(status='delivered').count()
        cancelled_requests = ServiceCenterRequest.objects.filter(status='cancelled').count()
        
        # Recent trends (last 7 days)
        last_7_days = timezone.now() - timedelta(days=7)
        recent_requests = ServiceCenterRequest.objects.filter(created_at__gte=last_7_days).count()
        recent_delivered = ServiceCenterRequest.objects.filter(status='delivered', created_at__gte=last_7_days).count()
        
        # Agent performance
        active_agents_count = StaffProfile.objects.filter(staff_type='delivery_agent', active_status=True).count()
        
        return Response({
            'stats': {
                'total_requests': total_requests,
                'pending_requests': pending_requests,
                'in_transit_requests': in_transit_requests,
                'delivered_requests': delivered_requests,
                'cancelled_requests': cancelled_requests,
                'recent_requests': recent_requests,
                'recent_delivered': recent_delivered,
                'active_agents_count': active_agents_count
            }
        })

    @action(detail=True, methods=['patch'], url_path='ops-assign-agent')
    def ops_assign_agent(self, request, pk=None):
        staff_profile = getattr(request.user, 'staff_profile', None)
        if not request.user.is_superuser and (not staff_profile or staff_profile.staff_type != 'operations_manager'):
            return Response({'error': 'Only operations managers can perform this action.'}, status=status.HTTP_403_FORBIDDEN)
            
        try:
            req = get_object_or_404(ServiceCenterRequest, pk=pk)
        except DjangoValidationError:
            return Response({'error': 'Invalid request ID format'}, status=status.HTTP_400_BAD_REQUEST)
            
        is_third_party = request.data.get('third_party_delivery')
        if is_third_party:
            req.assigned_staff = None
            req.third_party_delivery = True
            req.third_party_service_name = request.data.get('third_party_service_name', '')
            req.third_party_tracking_id = request.data.get('third_party_tracking_id', '')
            if req.status in ['pending', 'sourced']:
                req.status = 'assigned_to_staff'
            req.save()
            return Response({'status': '3rd party agent assigned successfully', 'agent_name': f"3rd Party ({req.third_party_service_name})"})
            
        agent_id = request.data.get('agent_id')
        if not agent_id:
            # Unassign
            req.assigned_staff = None
            req.third_party_delivery = False
            req.third_party_service_name = ''
            req.third_party_tracking_id = ''
            if req.status == 'assigned_to_staff':
                if req.b2b_orders.exists():
                    req.status = 'sourced'
                else:
                    req.status = 'pending'
            req.save()
            return Response({'status': 'Unassigned successfully'})
            
        agent = get_object_or_404(StaffProfile, id=agent_id, staff_type='delivery_agent')
        req.assigned_staff = agent
        req.third_party_delivery = False
        req.third_party_service_name = ''
        req.third_party_tracking_id = ''
        if req.status in ['pending', 'sourced']:
            req.status = 'assigned_to_staff'
        req.save()
        
        return Response({'status': 'Agent assigned successfully', 'agent_name': agent.full_name})

    @action(detail=True, methods=['patch'], url_path='ops-update-status')
    def ops_update_status(self, request, pk=None):
        staff_profile = getattr(request.user, 'staff_profile', None)
        if not request.user.is_superuser and (not staff_profile or staff_profile.staff_type != 'operations_manager'):
            return Response({'error': 'Only operations managers can perform this action.'}, status=status.HTTP_403_FORBIDDEN)
            
        try:
            req = get_object_or_404(ServiceCenterRequest, pk=pk)
        except DjangoValidationError:
            return Response({'error': 'Invalid request ID format'}, status=status.HTTP_400_BAD_REQUEST)
            
        new_status = request.data.get('status')
        valid_statuses = ['pending', 'sourced', 'assigned_to_staff', 'in_transit', 'delivered', 'cancelled']
        
        if new_status not in valid_statuses:
            return Response({'error': f'Invalid status. Must be one of: {", ".join(valid_statuses)}'}, status=status.HTTP_400_BAD_REQUEST)
            
        status_order = {
            'pending': 0,
            'sourced': 1,
            'assigned_to_staff': 2,
            'in_transit': 3,
            'delivered': 4,
            'cancelled': 99
        }
        
        current_order = status_order.get(req.status, 0)
        new_order = status_order.get(new_status, 0)
        
        if req.status == 'delivered' and new_status != 'delivered':
            return Response({'error': 'Cannot change status of a delivered request.'}, status=status.HTTP_400_BAD_REQUEST)
            
        if req.status == 'cancelled' and new_status != 'cancelled':
            return Response({'error': 'Cannot un-cancel a request.'}, status=status.HTTP_400_BAD_REQUEST)
            
        if new_order < current_order and new_status != 'cancelled':
            return Response({'error': 'Status can only progress forward.'}, status=status.HTTP_400_BAD_REQUEST)
            
        if new_status == 'cancelled' and req.status != 'cancelled':
            # Don't override if already cancelled by someone else, although Ops manager can.
            # But the requirement says "should not overide each other cancallation"
            reason = request.data.get('cancellation_reason', 'No reason provided')
            req.cancellation_reason = reason
            req.cancelled_by = f"Operations Manager - {request.user.username}"
            
        req.status = new_status
        req.save()
        
        return Response({'status': f'Request status updated to {new_status}'})

def _staff_base_queryset():
    return (
        StaffProfile.objects.select_related('user')
        .annotate(_assigned_requests_count=Count('assigned_requests'))
        .order_by('full_name')
    )


def _generate_unique_username(full_name: str, staff_type: str) -> str:
    import re
    import uuid
    from django.contrib.auth import get_user_model

    User = get_user_model()
    slug = re.sub(r'[^a-z0-9]+', '.', (full_name or '').strip().lower()).strip('.')
    base = (slug or staff_type or 'staff')[:32]
    if len(base) < 3:
        base = f"{base}.staff"
    candidate = base
    counter = 1
    while User.objects.filter(username__iexact=candidate).exists():
        candidate = f"{base}{counter}"
        counter += 1
        if counter > 99:
            candidate = f"{base}_{uuid.uuid4().hex[:6]}"
            break
    return candidate


def _create_staff_member(data):
    from django.contrib.auth import get_user_model

    User = get_user_model()
    serializer = StaffCreateSerializer(data=data)
    serializer.is_valid(raise_exception=True)
    validated = serializer.validated_data

    full_name = validated['full_name']
    staff_type = validated['staff_type']
    username = validated.get('username') or _generate_unique_username(full_name, staff_type)
    email = validated.get('email', '')
    password = validated['password']
    phone = validated.get('phone', '')
    vehicle_number = validated.get('vehicle_number', '')
    active_status = validated.get('active_status', True)
    first_name, last_name = _split_full_name(full_name)

    with transaction.atomic():
        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
            is_staff=True,
            is_active=active_status,
        )
        profile = StaffProfile.objects.create(
            user=user,
            full_name=full_name,
            staff_type=staff_type,
            phone=phone,
            vehicle_number=vehicle_number,
            active_status=active_status,
        )
    return _staff_base_queryset().get(pk=profile.pk)


def _update_staff_member(profile: StaffProfile, data, acting_user):
    serializer = StaffUpdateSerializer(data=data, context={'profile': profile})
    serializer.is_valid(raise_exception=True)
    validated = serializer.validated_data

    if 'active_status' in validated and not validated['active_status']:
        if acting_user and profile.user_id == acting_user.id:
            raise ValidationError({'active_status': 'You cannot deactivate your own account.'})

    user = profile.user
    user_fields = []
    profile_fields = []

    if 'full_name' in validated:
        profile.full_name = validated['full_name']
        profile_fields.append('full_name')
        first_name, last_name = _split_full_name(validated['full_name'])
        user.first_name = first_name
        user.last_name = last_name
        user_fields.extend(['first_name', 'last_name'])

    if 'username' in validated and validated['username'] != user.username:
        user.username = validated['username']
        user_fields.append('username')

    if 'email' in validated and validated['email'] != user.email:
        user.email = validated['email']
        user_fields.append('email')

    if 'staff_type' in validated:
        profile.staff_type = validated['staff_type']
        profile_fields.append('staff_type')

    if 'phone' in validated:
        profile.phone = validated['phone']
        profile_fields.append('phone')

    if 'vehicle_number' in validated:
        profile.vehicle_number = validated['vehicle_number']
        profile_fields.append('vehicle_number')

    if 'active_status' in validated:
        profile.active_status = validated['active_status']
        profile_fields.append('active_status')
        user.is_active = validated['active_status']
        user_fields.append('is_active')

    new_password = validated.get('new_password')
    if new_password:
        user.set_password(new_password)
        user_fields.append('password')

    if not user.is_staff:
        user.is_staff = True
        user_fields.append('is_staff')

    with transaction.atomic():
        if user_fields:
            user.save(update_fields=list(dict.fromkeys(user_fields)))
        if profile_fields:
            profile.save(update_fields=list(dict.fromkeys(profile_fields)))

    return _staff_base_queryset().get(pk=profile.pk)


class AdminStaffViewSet(viewsets.ViewSet):
    """Full admin staff management API: CRUD, username update, password change, status sync & bulk ops."""

    permission_classes = [permissions.IsAuthenticated, permissions.IsAdminUser]

    def _build_summary(self):
        all_qs = StaffProfile.objects.select_related('user').all()
        total = all_qs.count()
        active = all_qs.filter(active_status=True, user__is_active=True).count()
        by_role = {code: 0 for code, _ in StaffProfile.STAFF_TYPE_CHOICES}
        for row in all_qs.values('staff_type').annotate(cnt=Count('id')):
            by_role[row['staff_type']] = row['cnt']
        return {
            'total': total,
            'active': active,
            'inactive': max(0, total - active),
            'by_role': by_role,
        }

    def list(self, request):
        qs = _staff_base_queryset()
        search = (request.query_params.get('search') or '').strip()
        staff_type = (request.query_params.get('staff_type') or '').strip()
        status_filter = (request.query_params.get('status') or '').strip().lower()
        ordering = (request.query_params.get('ordering') or 'full_name').strip()

        if search:
            qs = qs.filter(
                Q(full_name__icontains=search)
                | Q(user__username__icontains=search)
                | Q(user__email__icontains=search)
                | Q(phone__icontains=search)
                | Q(vehicle_number__icontains=search)
            )
        if staff_type and staff_type != 'all':
            qs = qs.filter(staff_type=staff_type)
        if status_filter == 'active':
            qs = qs.filter(active_status=True, user__is_active=True)
        elif status_filter == 'inactive':
            qs = qs.filter(Q(active_status=False) | Q(user__is_active=False))

        ordering_map = {
            'full_name': 'full_name',
            '-full_name': '-full_name',
            'date_joined': 'user__date_joined',
            '-date_joined': '-user__date_joined',
            'last_login': 'user__last_login',
            '-last_login': '-user__last_login',
            'staff_type': 'staff_type',
            'username': 'user__username',
        }
        qs = qs.order_by(ordering_map.get(ordering, 'full_name'))

        serializer = StaffProfileSerializer(qs, many=True)
        return Response({
            'results': serializer.data,
            'summary': self._build_summary(),
        })

    def create(self, request):
        profile = _create_staff_member(request.data)
        return Response(StaffProfileSerializer(profile).data, status=status.HTTP_201_CREATED)

    def retrieve(self, request, pk=None):
        profile = get_object_or_404(_staff_base_queryset(), pk=pk)
        return Response(StaffProfileSerializer(profile).data)

    def update(self, request, pk=None):
        profile = get_object_or_404(StaffProfile.objects.select_related('user'), pk=pk)
        updated = _update_staff_member(profile, request.data, request.user)
        return Response(StaffProfileSerializer(updated).data)

    def partial_update(self, request, pk=None):
        return self.update(request, pk=pk)

    def destroy(self, request, pk=None):
        profile = get_object_or_404(StaffProfile.objects.select_related('user'), pk=pk)
        if profile.user_id == request.user.id:
            return Response(
                {'error': 'You cannot delete your own account.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        with transaction.atomic():
            user = profile.user
            profile.delete()
            user.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['post'], url_path='change-password')
    def change_password(self, request, pk=None):
        profile = get_object_or_404(StaffProfile.objects.select_related('user'), pk=pk)
        serializer = StaffPasswordChangeSerializer(data=request.data, context={'profile': profile})
        serializer.is_valid(raise_exception=True)

        user = profile.user
        user.set_password(serializer.validated_data['new_password'])
        user.save(update_fields=['password'])

        return Response({
            'status': 'password_updated',
            'message': f"Password updated for @{user.username}.",
            'staff': StaffProfileSerializer(_staff_base_queryset().get(pk=profile.pk)).data,
        })

    @action(detail=True, methods=['post'], url_path='update-username')
    def update_username(self, request, pk=None):
        profile = get_object_or_404(StaffProfile.objects.select_related('user'), pk=pk)
        serializer = StaffUsernameUpdateSerializer(data=request.data, context={'profile': profile})
        serializer.is_valid(raise_exception=True)

        user = profile.user
        old_username = user.username
        new_username = serializer.validated_data['username']
        if new_username != old_username:
            user.username = new_username
            user.save(update_fields=['username'])

        return Response({
            'status': 'username_updated',
            'old_username': old_username,
            'username': new_username,
            'message': f"Username updated from @{old_username} to @{new_username}.",
            'staff': StaffProfileSerializer(_staff_base_queryset().get(pk=profile.pk)).data,
        })

    @action(detail=True, methods=['post'], url_path='toggle-status')
    def toggle_status(self, request, pk=None):
        profile = get_object_or_404(StaffProfile.objects.select_related('user'), pk=pk)
        currently_active = bool(profile.active_status and profile.user.is_active)
        next_active = not currently_active

        if not next_active and profile.user_id == request.user.id:
            return Response(
                {'error': 'You cannot suspend your own account.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            profile.active_status = next_active
            profile.save(update_fields=['active_status'])
            profile.user.is_active = next_active
            profile.user.save(update_fields=['is_active'])

        refreshed = _staff_base_queryset().get(pk=profile.pk)
        return Response({
            'status': 'activated' if next_active else 'suspended',
            'staff': StaffProfileSerializer(refreshed).data,
        })

    @action(detail=False, methods=['post'], url_path='bulk-action')
    def bulk_action(self, request):
        action_name = (request.data.get('action') or '').strip().lower()
        raw_ids = request.data.get('ids') or []
        if not isinstance(raw_ids, list) or not raw_ids:
            return Response({'error': 'Select at least one staff member.'}, status=status.HTTP_400_BAD_REQUEST)

        profiles = list(StaffProfile.objects.select_related('user').filter(pk__in=raw_ids))
        if not profiles:
            return Response({'error': 'No matching staff members found.'}, status=status.HTTP_404_NOT_FOUND)

        updated_count = 0
        skipped_self = False

        with transaction.atomic():
            if action_name == 'activate':
                for p in profiles:
                    p.active_status = True
                    p.save(update_fields=['active_status'])
                    p.user.is_active = True
                    p.user.save(update_fields=['is_active'])
                    updated_count += 1
            elif action_name == 'deactivate':
                for p in profiles:
                    if p.user_id == request.user.id:
                        skipped_self = True
                        continue
                    p.active_status = False
                    p.save(update_fields=['active_status'])
                    p.user.is_active = False
                    p.user.save(update_fields=['is_active'])
                    updated_count += 1
            elif action_name == 'change_role':
                new_role = (request.data.get('staff_type') or '').strip()
                valid_roles = {c[0] for c in StaffProfile.STAFF_TYPE_CHOICES}
                if new_role not in valid_roles:
                    return Response({'error': 'Invalid staff role selected.'}, status=status.HTTP_400_BAD_REQUEST)
                for p in profiles:
                    p.staff_type = new_role
                    p.save(update_fields=['staff_type'])
                    updated_count += 1
            else:
                return Response({'error': f"Unsupported bulk action '{action_name}'."}, status=status.HTTP_400_BAD_REQUEST)

        return Response({
            'updated_count': updated_count,
            'skipped_self': skipped_self,
            'summary': self._build_summary(),
        })


class AdminDashboardViewSet(viewsets.ViewSet):
    permission_classes = [permissions.IsAuthenticated, permissions.IsAdminUser]

    @action(detail=False, methods=['get'], url_path='service-centers')
    def service_centers(self, request):
        service_centers = ServiceCenterProfile.objects.all().order_by('center_name')
        serializer = ServiceCenterProfileSerializer(service_centers, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get', 'post'], url_path='agents')
    def agents(self, request):
        if request.method == 'GET':
            agents = _staff_base_queryset()
            serializer = StaffProfileSerializer(agents, many=True)
            return Response(serializer.data)
        elif request.method == 'POST':
            data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
            if not data.get('password'):
                return Response(
                    {'password': ['An initial password (minimum 8 characters) is required.']},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            profile = _create_staff_member(data)
            return Response(StaffProfileSerializer(profile).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['get', 'put', 'patch', 'delete'], url_path='agents')
    def agent_detail(self, request, pk=None):
        profile = get_object_or_404(StaffProfile.objects.select_related('user'), pk=pk)

        if request.method == 'GET':
            return Response(StaffProfileSerializer(_staff_base_queryset().get(pk=profile.pk)).data)

        if request.method == 'DELETE':
            if profile.user_id == request.user.id:
                return Response({'error': 'You cannot delete your own account.'}, status=status.HTTP_400_BAD_REQUEST)
            with transaction.atomic():
                user = profile.user
                profile.delete()
                user.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)

        updated = _update_staff_member(profile, request.data, request.user)
        return Response(StaffProfileSerializer(updated).data)

    @action(detail=False, methods=['get'], url_path='service-requests')
    def service_requests(self, request):
        requests = ServiceCenterRequest.objects.all().select_related('service_center', 'assigned_staff').order_by('-created_at')
        serializer = ServiceCenterRequestSerializer(requests, many=True)
        return Response(serializer.data)

class CustomerDashboardViewSet(viewsets.ViewSet):
    permission_classes = [permissions.IsAuthenticated]

    @staticmethod
    def _get_or_create_customer(user):
        from django.db import ProgrammingError, connection
        from .models import CustomerProfile
        try:
            customer, _ = CustomerProfile.objects.get_or_create(user=user)
            return customer
        except ProgrammingError as exc:
            if 'last_selected_vehicle_id' not in str(exc):
                raise
            with connection.cursor() as cursor:
                if connection.vendor == 'postgresql':
                    cursor.execute(
                        "ALTER TABLE workflows_customerprofile "
                        "ADD COLUMN IF NOT EXISTS last_selected_vehicle_id bigint NULL "
                        "REFERENCES workflows_vehicle(id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED;"
                    )
                    cursor.execute(
                        "CREATE INDEX IF NOT EXISTS workflows_customerprofile_last_selected_vehicle_id_idx "
                        "ON workflows_customerprofile (last_selected_vehicle_id);"
                    )
                else:
                    cursor.execute(
                        "ALTER TABLE workflows_customerprofile "
                        "ADD COLUMN last_selected_vehicle_id integer NULL;"
                    )
            customer, _ = CustomerProfile.objects.get_or_create(user=user)
            return customer

    @action(detail=False, methods=['get', 'post'], url_path='vehicles')
    def my_vehicles(self, request):
        from django.utils import timezone
        customer = self._get_or_create_customer(request.user)
        if request.method == 'POST':
            serializer = VehicleSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            extra = {'owner': customer}
            init_km = serializer.validated_data.get('initial_mileage_km')
            curr_km = serializer.validated_data.get('current_mileage_km')
            if init_km is not None and curr_km is None:
                extra['current_mileage_km'] = init_km
                extra['mileage_updated_at'] = timezone.now()
            elif curr_km is not None:
                if init_km is None:
                    extra['initial_mileage_km'] = curr_km
                extra['mileage_updated_at'] = timezone.now()
            created = serializer.save(**extra)
            customer.last_selected_vehicle = created
            customer.save(update_fields=['last_selected_vehicle'])
            created.owner = customer
            return Response(VehicleSerializer(created).data, status=201)
        vehicles = Vehicle.objects.select_related('owner').filter(owner=customer).order_by('-id')
        serializer = VehicleSerializer(vehicles, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['post'], url_path=r'vehicles/(?P<vehicle_id>\d+)/select')
    def select_vehicle(self, request, vehicle_id=None):
        customer = self._get_or_create_customer(request.user)
        vehicle = get_object_or_404(Vehicle.objects.select_related('owner'), pk=vehicle_id, owner=customer)
        if customer.last_selected_vehicle_id != vehicle.id:
            customer.last_selected_vehicle = vehicle
            customer.save(update_fields=['last_selected_vehicle'])
        vehicle.owner = customer
        return Response({
            'selected_vehicle_id': vehicle.id,
            'vehicle': VehicleSerializer(vehicle).data,
        })

    @action(detail=False, methods=['get', 'put', 'patch', 'delete'], url_path=r'vehicles/(?P<vehicle_id>\d+)')
    def vehicle_detail(self, request, vehicle_id=None):
        from django.utils import timezone
        customer = self._get_or_create_customer(request.user)
        vehicle = get_object_or_404(Vehicle.objects.select_related('owner'), pk=vehicle_id, owner=customer)
        if request.method == 'DELETE':
            was_selected = customer.last_selected_vehicle_id == vehicle.id
            vehicle.delete()
            if was_selected:
                next_vehicle = Vehicle.objects.filter(owner=customer).order_by('-id').first()
                customer.last_selected_vehicle = next_vehicle
                customer.save(update_fields=['last_selected_vehicle'])
            return Response(status=204)
        if request.method in ('PUT', 'PATCH'):
            serializer = VehicleSerializer(
                vehicle,
                data=request.data,
                partial=(request.method == 'PATCH'),
            )
            serializer.is_valid(raise_exception=True)
            extra = {'owner': customer}
            if (
                'current_mileage_km' in serializer.validated_data
                or 'initial_mileage_km' in serializer.validated_data
            ):
                extra['mileage_updated_at'] = timezone.now()
                if (
                    vehicle.initial_mileage_km is None
                    and 'initial_mileage_km' not in serializer.validated_data
                    and serializer.validated_data.get('current_mileage_km') is not None
                ):
                    extra['initial_mileage_km'] = serializer.validated_data['current_mileage_km']
            updated = serializer.save(**extra)
            return Response(VehicleSerializer(updated).data)
        return Response(VehicleSerializer(vehicle).data)

    def vehicle_replacements(self, request, vehicle_id=None):
        from django.utils import timezone
        from .models import CustomerProfile
        customer, _ = CustomerProfile.objects.get_or_create(user=request.user)
        vehicle = get_object_or_404(Vehicle, pk=vehicle_id, owner=customer)
        if request.method == 'POST':
            serializer = VehiclePartReplacementSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            record = serializer.save(vehicle=vehicle)
            # Advance odometer & last_service_date automatically when replacement is newer/higher
            updated_fields = []
            if vehicle.initial_mileage_km is None:
                vehicle.initial_mileage_km = record.replaced_at_km
                updated_fields.append('initial_mileage_km')
            if vehicle.current_mileage_km is None or record.replaced_at_km > vehicle.current_mileage_km:
                vehicle.current_mileage_km = record.replaced_at_km
                vehicle.mileage_updated_at = timezone.now()
                updated_fields.extend(['current_mileage_km', 'mileage_updated_at'])
            if vehicle.last_service_date is None or record.replaced_date > vehicle.last_service_date:
                vehicle.last_service_date = record.replaced_date
                updated_fields.append('last_service_date')
            if updated_fields:
                vehicle.save(update_fields=list(dict.fromkeys(updated_fields)))
            return Response(VehiclePartReplacementSerializer(record).data, status=201)
        items = VehiclePartReplacement.objects.filter(vehicle=vehicle)
        return Response(VehiclePartReplacementSerializer(items, many=True).data)

    def vehicle_replacement_detail(self, request, vehicle_id=None, replacement_id=None):
        from .models import CustomerProfile
        customer, _ = CustomerProfile.objects.get_or_create(user=request.user)
        vehicle = get_object_or_404(Vehicle, pk=vehicle_id, owner=customer)
        record = get_object_or_404(VehiclePartReplacement, pk=replacement_id, vehicle=vehicle)
        record.delete()
        return Response(status=204)

    def vehicle_obd_logs(self, request, vehicle_id=None):
        from .models import CustomerProfile
        customer, _ = CustomerProfile.objects.get_or_create(user=request.user)
        vehicle = get_object_or_404(Vehicle, pk=vehicle_id, owner=customer)
        if request.method == 'POST':
            serializer = VehicleObdScanLogSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            log = serializer.save(vehicle=vehicle)
            return Response(VehicleObdScanLogSerializer(log).data, status=201)
        logs = VehicleObdScanLog.objects.filter(vehicle=vehicle)
        return Response(VehicleObdScanLogSerializer(logs, many=True).data)

    def vehicle_obd_log_detail(self, request, vehicle_id=None, log_id=None):
        from .models import CustomerProfile
        customer, _ = CustomerProfile.objects.get_or_create(user=request.user)
        vehicle = get_object_or_404(Vehicle, pk=vehicle_id, owner=customer)
        log = get_object_or_404(VehicleObdScanLog, pk=log_id, vehicle=vehicle)
        log.delete()
        return Response(status=204)

    def vehicle_ai_diagnose(self, request, vehicle_id=None):
        from .models import CustomerProfile
        from .ai_diagnostics import diagnose_vehicle_with_ai
        customer, _ = CustomerProfile.objects.get_or_create(user=request.user)
        vehicle = get_object_or_404(Vehicle, pk=vehicle_id, owner=customer)
        dtc_codes = request.data.get('dtc_codes') if isinstance(request.data, dict) else None
        telemetry = request.data.get('telemetry') if isinstance(request.data, dict) else None
        notes = str(request.data.get('notes') or '').strip() if isinstance(request.data, dict) else ''
        result = diagnose_vehicle_with_ai(
            vehicle=vehicle,
            dtc_codes=dtc_codes if isinstance(dtc_codes, list) else None,
            telemetry=telemetry if isinstance(telemetry, dict) else None,
            notes=notes,
        )
        return Response(result)

    def vehicle_service_kit(self, request, vehicle_id=None):
        from .models import CustomerProfile
        from .ai_diagnostics import build_vehicle_service_kit
        customer, _ = CustomerProfile.objects.get_or_create(user=request.user)
        vehicle = get_object_or_404(Vehicle, pk=vehicle_id, owner=customer)
        kit = build_vehicle_service_kit(vehicle)
        return Response(kit)

    def register_push_token(self, request):
        from .models import ExpoPushToken
        token = str(request.data.get('token') or '').strip()
        if not token:
            raise ValidationError({'token': 'Push token is required.'})
        if request.method == 'DELETE':
            ExpoPushToken.objects.filter(user=request.user, token=token).update(is_active=False)
            return Response(status=204)
        platform_name = str(request.data.get('platform') or 'android').strip()[:20]
        device_name = str(request.data.get('device_name') or '').strip()[:120]
        obj, _ = ExpoPushToken.objects.update_or_create(
            token=token,
            defaults={
                'user': request.user,
                'platform': platform_name,
                'device_name': device_name,
                'is_active': True,
            },
        )
        return Response({'id': obj.id, 'token': obj.token, 'is_active': obj.is_active}, status=201)

    def maintenance_reminders(self, request):
        from .models import CustomerProfile
        from .maintenance_reminders import compute_due_reminders_for_customer
        customer, _ = CustomerProfile.objects.get_or_create(user=request.user)
        alerts = compute_due_reminders_for_customer(customer)
        return Response({'count': len(alerts), 'reminders': alerts})

    @action(detail=False, methods=['get'], url_path='service-history')
    def service_history(self, request):
        import re as _re
        from .models import CustomerProfile
        from .garage_intake_service import ensure_garage_intake_table, serialize_garage_intake

        ensure_garage_intake_table()
        customer, _ = CustomerProfile.objects.get_or_create(user=request.user)
        user_vehicles = list(Vehicle.objects.filter(owner=customer).only('id', 'license_plate'))
        vehicle_ids = [v.id for v in user_vehicles]
        plate_norms = {
            _re.sub(r'[^A-Z0-9]', '', (v.license_plate or '').upper())
            for v in user_vehicles
            if v.license_plate
        }
        raw_phone = getattr(customer, 'phone', '') or getattr(getattr(request.user, 'profile', None), 'phone', '') or ''
        phone_digits = _re.sub(r'\D+', '', str(raw_phone))[-9:]

        qs = GarageVehicleIntake.objects.select_related('service_center', 'vehicle').order_by('-created_at')[:200]
        matched = []
        for intake in qs:
            i_plate = _re.sub(r'[^A-Z0-9]', '', (intake.license_plate or '').upper())
            i_phone = _re.sub(r'\D+', '', (intake.customer_phone or ''))[-9:]
            if (
                (intake.vehicle_id and intake.vehicle_id in vehicle_ids)
                or (i_plate and i_plate in plate_norms)
                or (phone_digits and len(phone_digits) == 9 and i_phone == phone_digits)
            ):
                matched.append(serialize_garage_intake(intake, include_private=False))

        return Response({'count': len(matched), 'intakes': matched})

    @action(detail=True, methods=['get'], url_path='history')
    def vehicle_history(self, request, pk=None):
        from .models import CustomerProfile
        customer, _ = CustomerProfile.objects.get_or_create(user=request.user)
        vehicle = get_object_or_404(Vehicle, pk=pk, owner=customer)
        jobs = JobCard.objects.filter(vehicle=vehicle).select_related('service_center').prefetch_related('services', 'services__service', 'services__service__service_type').order_by('-created_at')
        return Response({
            'vehicle': VehicleSerializer(vehicle).data,
            'jobs': JobCardSerializer(jobs, many=True).data
        })
        
    @action(detail=True, methods=['get'], url_path='job-card')
    def job_card_detail(self, request, pk=None):
        customer = request.user.customer_profile
        job = get_object_or_404(JobCard, pk=pk, vehicle__owner=customer)
        serializer = JobCardSerializer(job)
        return Response(serializer.data)
        
    def _scheduled_job(self, request, pk):
        customer = request.user.customer_profile
        job = get_object_or_404(JobCard, pk=pk, vehicle__owner=customer)
        if job.status != 'scheduled':
            raise ValidationError('Only scheduled services can be changed.')
        return job

    @action(detail=True, methods=['post'], url_path='cancel')
    def cancel_job(self, request, pk=None):
        job = self._scheduled_job(request, pk)
        job.status = 'cancelled'
        job.save(update_fields=['status'])
        return Response(JobCardSerializer(job).data)

    @action(detail=True, methods=['post'], url_path='reschedule')
    def reschedule_job(self, request, pk=None):
        from django.utils import timezone
        from django.utils.dateparse import parse_datetime
        job = self._scheduled_job(request, pk)
        new_dt = parse_datetime(str(request.data.get('scheduled_for', '')))
        if new_dt is None:
            raise ValidationError({'scheduled_for': 'Provide a valid date/time.'})
        if timezone.is_naive(new_dt):
            new_dt = timezone.make_aware(new_dt)
        if new_dt <= timezone.now():
            raise ValidationError({'scheduled_for': 'Date must be in the future.'})
        job.scheduled_for = new_dt
        job.save(update_fields=['scheduled_for'])
        return Response(JobCardSerializer(job).data)

    @action(detail=False, methods=['get'], url_path='wallet')
    def wallet(self, request):
        customer = request.user.customer_profile
        transactions = TransactionLedger.objects.filter(customer=customer).order_by('-timestamp')
        serializer = TransactionLedgerSerializer(transactions, many=True)
        return Response(serializer.data)


_MAKE_ALIASES = {
    'MERCEDES-BENZ': 'MERCEDES',
    'MERCEDES BENZ': 'MERCEDES',
    'CHEVROLET': 'CHEVY',
    'VW': 'VOLKSWAGEN',
    'MICRO / MG': 'GENERIC',
}


def _normalize_dtc_make(raw_make):
    if not raw_make:
        return ''
    cleaned = str(raw_make).strip().upper()
    return _MAKE_ALIASES.get(cleaned, cleaned)


def _fallback_dtc_payload(code):
    prefix = code[:1] if code else 'P'
    category = prefix if prefix in ('P', 'C', 'B', 'U') else 'P'
    system_map = {
        'P': 'Powertrain (Engine / Transmission)',
        'C': 'Chassis / ABS / Braking / Steering',
        'B': 'Body / Restraints / Interior',
        'U': 'Network / CAN Bus Communication',
    }
    system = system_map.get(category, 'Powertrain')
    if code.startswith(('P07', 'P08', 'P09')):
        system = 'Transmission / CVT'
    elif code.startswith(('P0A', 'P0B', 'P0C')):
        system = 'Hybrid / EV Propulsion & High-Voltage'
    return {
        'id': None,
        'code': code,
        'manufacturer': 'GENERIC',
        'category': category,
        'is_generic': True,
        'title': f'{system} Diagnostic Trouble Code ({code})',
        'system': system,
        'severity': 'warning',
        'description': 'Standard SAE J2012 diagnostic trouble code reported by the vehicle ECU.',
        'driver_advice': 'If the Check Engine Light is flashing or drivability is affected, have a qualified technician inspect the vehicle promptly.',
        'part_search_queries': [],
        'category_slug': '',
        'found': False,
    }


def _pick_best_dtc(rows, normalized_make):
    if not rows:
        return None
    if normalized_make:
        for row in rows:
            if row.manufacturer == normalized_make:
                return row
    for row in rows:
        if row.manufacturer == 'GENERIC' or row.is_generic:
            return row
    return rows[0]


class ObdDtcViewSet(viewsets.ViewSet):
    """Public read-only OBD-II Diagnostic Trouble Code (SAE J2012 + OEM) lookup API."""
    permission_classes = [permissions.AllowAny]

    def list(self, request):
        qs = ObdDtcDefinition.objects.all()
        search = (request.query_params.get('search') or request.query_params.get('q') or '').strip()
        category = (request.query_params.get('category') or '').strip().upper()
        manufacturer = _normalize_dtc_make(
            request.query_params.get('manufacturer') or request.query_params.get('make') or ''
        )
        severity = (request.query_params.get('severity') or '').strip().lower()
        generic_only = (request.query_params.get('generic_only') or '').strip().lower()

        if category in ('P', 'C', 'B', 'U'):
            qs = qs.filter(category=category)
        if manufacturer:
            qs = qs.filter(manufacturer=manufacturer)
        if severity in ('critical', 'warning', 'info'):
            qs = qs.filter(severity=severity)
        if generic_only in ('1', 'true', 'yes'):
            qs = qs.filter(is_generic=True)

        if search:
            upper_q = search.upper()
            qs = qs.filter(
                Q(code__istartswith=upper_q)
                | Q(title__icontains=search)
                | Q(system__icontains=search)
                | Q(manufacturer__icontains=upper_q)
            )

        try:
            page = max(1, int(request.query_params.get('page', 1)))
        except (TypeError, ValueError):
            page = 1
        try:
            page_size = min(100, max(1, int(request.query_params.get('page_size', 30))))
        except (TypeError, ValueError):
            page_size = 30

        total = qs.count()
        offset = (page - 1) * page_size
        items = list(qs[offset:offset + page_size])
        total_pages = (total + page_size - 1) // page_size if total > 0 else 1

        return Response({
            'count': total,
            'page': page,
            'page_size': page_size,
            'total_pages': total_pages,
            'results': ObdDtcDefinitionSerializer(items, many=True).data,
        })

    def stats(self, request):
        total = ObdDtcDefinition.objects.count()
        unique_codes = ObdDtcDefinition.objects.values('code').distinct().count()
        by_cat = {
            row['category']: row['c']
            for row in ObdDtcDefinition.objects.values('category').annotate(c=Count('id'))
        }
        by_sev = {
            row['severity']: row['c']
            for row in ObdDtcDefinition.objects.values('severity').annotate(c=Count('id'))
        }
        manufacturers = list(
            ObdDtcDefinition.objects.values('manufacturer')
            .annotate(count=Count('id'))
            .order_by('-count', 'manufacturer')
        )
        return Response({
            'total': total,
            'unique_codes': unique_codes,
            'by_category': by_cat,
            'by_severity': by_sev,
            'manufacturers': manufacturers,
        })

    def retrieve_code(self, request, code=None):
        clean_code = (code or '').strip().upper()
        if not clean_code:
            raise ValidationError({'code': 'DTC code is required.'})
        make = _normalize_dtc_make(request.query_params.get('make') or request.query_params.get('manufacturer') or '')
        rows = list(ObdDtcDefinition.objects.filter(code=clean_code))
        best = _pick_best_dtc(rows, make)
        if best:
            resolved = ObdDtcDefinitionSerializer(best).data
            resolved['found'] = True
        else:
            resolved = _fallback_dtc_payload(clean_code)
        return Response({
            'code': clean_code,
            'resolved': resolved,
            'all_definitions': ObdDtcDefinitionSerializer(rows, many=True).data,
        })

    def batch_lookup(self, request):
        raw_codes = request.data.get('codes')
        if not isinstance(raw_codes, list):
            raise ValidationError({'codes': 'Provide a list of DTC code strings.'})
        clean_codes = []
        seen = set()
        for c in raw_codes[:100]:
            norm = str(c or '').strip().upper()
            if norm and norm not in seen:
                seen.add(norm)
                clean_codes.append(norm)

        make = _normalize_dtc_make(request.data.get('make') or request.data.get('manufacturer') or '')
        rows = list(ObdDtcDefinition.objects.filter(code__in=clean_codes))
        grouped = {}
        for row in rows:
            grouped.setdefault(row.code, []).append(row)

        results = {}
        for code in clean_codes:
            best = _pick_best_dtc(grouped.get(code, []), make)
            if best:
                payload = ObdDtcDefinitionSerializer(best).data
                payload['found'] = True
                results[code] = payload
            else:
                results[code] = _fallback_dtc_payload(code)

        return Response({'count': len(results), 'results': results})


class PublicServiceTrackView(viewsets.views.APIView):
    """Public unauthenticated endpoint opened by customers from the SMS web link."""

    permission_classes = [permissions.AllowAny]

    def get(self, request, token: str):
        from .garage_intake_service import ensure_garage_intake_table, serialize_garage_intake

        ensure_garage_intake_table()
        intake = get_object_or_404(
            GarageVehicleIntake.objects.select_related('service_center', 'vehicle'),
            public_token=token,
        )
        return Response(serialize_garage_intake(intake, include_private=False))



