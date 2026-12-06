from rest_framework import viewsets, permissions, status
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.filters import SearchFilter
from django.shortcuts import get_object_or_404
from django.db import transaction
from .models import (
    SupplierInventory, ServiceCenterRequest, SupplierB2BOrder, SupplierWalkinSale, ServiceType,
    ServiceCenterProfile, StaffProfile, Vehicle, JobCard, TransactionLedger
)
from .serializers import (
    SupplierInventorySerializer, WalkinSaleSerializer,
    ServiceCenterRequestSerializer, SupplierB2BOrderSerializer, ServiceTypeSerializer,
    ServiceCenterProfileSerializer, StaffProfileSerializer, VehicleSerializer, JobCardSerializer, TransactionLedgerSerializer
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
    API endpoint that allows Service Types to be viewed or edited.
    """
    serializer_class = ServiceTypeSerializer
    # Allow any authenticated user to view, but maybe only staff to create.
    # For now, allow authenticated to do anything, or restrict write to staff.
    permission_classes = [permissions.IsAuthenticated]
    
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
            b2b_data.append({
                'id': str(order.id),
                'order_type': 'logivis_b2b',
                'created_at': order.created_at.isoformat() if order.created_at else None,
                'quantity': order.quantity,
                'status': order.status,
                'payout_status': order.payout_status,
                'total_amount': None, # Depends on Logivis pricing logic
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


from django.core.exceptions import ValidationError

class StaffDispatchViewSet(viewsets.ViewSet):
    permission_classes = [permissions.IsAuthenticated, IsStaffOrAdmin]

    @action(detail=True, methods=['patch'], url_path='assign')
    def assign(self, request, pk=None):
        try:
            req = get_object_or_404(ServiceCenterRequest, pk=pk)
        except ValidationError:
            return Response({'error': 'Invalid request ID format'}, status=status.HTTP_400_BAD_REQUEST)
            
        if req.status != 'pending':
            return Response({'error': 'Can only assign pending requests'}, status=status.HTTP_400_BAD_REQUEST)
        
        staff_profile = getattr(request.user, 'staff_profile', None)
        if not staff_profile:
            return Response({'error': 'You must be a staff member to take assignments'}, status=status.HTTP_403_FORBIDDEN)
            
        req.status = 'assigned_to_staff'
        req.assigned_staff = staff_profile
        req.save()
        return Response({'status': 'Assigned'})

    @action(detail=True, methods=['patch'], url_path='pickup')
    def pickup(self, request, pk=None):
        try:
            req = get_object_or_404(ServiceCenterRequest, pk=pk)
        except ValidationError:
            return Response({'error': 'Invalid request ID format'}, status=status.HTTP_400_BAD_REQUEST)
            
        req.status = 'in_transit'
        req.save()
        
        # Also update the B2B orders to picked_up
        for order in req.b2b_orders.all():
            order.status = 'picked_up'
            order.save()
            
        return Response({'status': 'Picked up'})

    @action(detail=True, methods=['patch'], url_path='deliver')
    def deliver(self, request, pk=None):
        try:
            req = get_object_or_404(ServiceCenterRequest, pk=pk)
        except ValidationError:
            return Response({'error': 'Invalid request ID format'}, status=status.HTTP_400_BAD_REQUEST)
            
        req.status = 'delivered'
        req.save()
        return Response({'status': 'Delivered'})

    @action(detail=False, methods=['get'], url_path='queue')
    def queue(self, request):
        staff_profile = getattr(request.user, 'staff_profile', None)
        
        from django.db.models import Q
        if staff_profile:
            runs = ServiceCenterRequest.objects.filter(
                Q(assigned_staff=staff_profile) | 
                (Q(status='sourced') & Q(assigned_staff__isnull=True))
            ).select_related('service_center').order_by('-created_at')
        elif request.user.is_staff or request.user.is_superuser:
            # Admin view: see all sourced or assigned runs
            runs = ServiceCenterRequest.objects.filter(
                Q(status='sourced') | Q(status='assigned_to_staff')
            ).select_related('service_center').order_by('-created_at')
        else:
            return Response({'error': 'You must be a staff member to view queue'}, status=status.HTTP_403_FORBIDDEN)
            
        serializer = ServiceCenterRequestSerializer(runs, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get', 'patch'], url_path='profile')
    def profile(self, request):
        staff_profile = getattr(request.user, 'staff_profile', None)
        if not staff_profile:
            return Response({'error': 'No staff profile found'}, status=status.HTTP_404_NOT_FOUND)

        if request.method == 'GET':
            serializer = StaffProfileSerializer(staff_profile)
            return Response(serializer.data)
        
        elif request.method == 'PATCH':
            serializer = StaffProfileSerializer(staff_profile, data=request.data, partial=True)
            if serializer.is_valid():
                serializer.save()
                return Response(serializer.data)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=['get'], url_path='ops-overview')
    def ops_overview(self, request):
        staff_profile = getattr(request.user, 'staff_profile', None)
        if not request.user.is_superuser and (not staff_profile or staff_profile.staff_type != 'operations_manager'):
            return Response({'error': 'Only operations managers can view this.'}, status=status.HTTP_403_FORBIDDEN)
            
        requests_qs = ServiceCenterRequest.objects.all().select_related('service_center', 'assigned_staff').order_by('-created_at')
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
        except ValidationError:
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
        except ValidationError:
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
            agents = StaffProfile.objects.all().order_by('full_name')
            serializer = StaffProfileSerializer(agents, many=True)
            return Response(serializer.data)
        elif request.method == 'POST':
            from django.contrib.auth import get_user_model
            import uuid
            User = get_user_model()
            
            full_name = request.data.get('full_name')
            staff_type = request.data.get('staff_type', 'delivery_agent')
            phone = request.data.get('phone', '')
            vehicle_number = request.data.get('vehicle_number', '')
            
            if not full_name:
                return Response({'error': 'Full name is required'}, status=status.HTTP_400_BAD_REQUEST)
                
            with transaction.atomic():
                username = f"{staff_type}_{uuid.uuid4().hex[:6]}"
                # Create user with default password
                user = User.objects.create_user(username=username, password='password123')
                
                profile = StaffProfile.objects.create(
                    user=user,
                    full_name=full_name,
                    staff_type=staff_type,
                    phone=phone,
                    vehicle_number=vehicle_number,
                    active_status=True
                )
                
            serializer = StaffProfileSerializer(profile)
            return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['put', 'patch', 'delete'], url_path='agents')
    def agent_detail(self, request, pk=None):
        profile = get_object_or_404(StaffProfile, pk=pk)
        
        if request.method == 'DELETE':
            user = profile.user
            profile.delete()
            user.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
            
        serializer = StaffProfileSerializer(profile, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=['get'], url_path='service-requests')
    def service_requests(self, request):
        requests = ServiceCenterRequest.objects.all().select_related('service_center', 'assigned_staff').order_by('-created_at')
        serializer = ServiceCenterRequestSerializer(requests, many=True)
        return Response(serializer.data)

class CustomerDashboardViewSet(viewsets.ViewSet):
    permission_classes = [permissions.IsAuthenticated]

    @action(detail=False, methods=['get', 'post'], url_path='vehicles')
    def my_vehicles(self, request):
        from .models import CustomerProfile
        customer, _ = CustomerProfile.objects.get_or_create(user=request.user)
        if request.method == 'POST':
            serializer = VehicleSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            serializer.save(owner=customer)
            return Response(serializer.data, status=201)
        vehicles = Vehicle.objects.filter(owner=customer).order_by('-id')
        serializer = VehicleSerializer(vehicles, many=True)
        return Response(serializer.data)
        
    @action(detail=True, methods=['get'], url_path='history')
    def vehicle_history(self, request, pk=None):
        customer = request.user.customer_profile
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

