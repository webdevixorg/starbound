import uuid
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Order
from .serializers import (
    OrderSerializer,
    VALID_PAYMENT_STATUSES,
    _append_timeline,
    _default_payment_status,
    _get_oms_dict,
)

User = get_user_model()
VALID_FULFILLMENT_STATUSES = {choice[0] for choice in Order.FULFILLMENT_STATUS_CHOICES}


def _is_staff_or_admin(user) -> bool:
    return bool(user and (user.is_staff or user.is_superuser or hasattr(user, 'staff_profile')))


class OrderViewSet(viewsets.ModelViewSet):
    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        user_id = self.request.GET.get('user_id')

        if user_id:
            try:
                target_user = User.objects.get(id=user_id)
                if _is_staff_or_admin(user):
                    qs = Order.objects.select_related('user').filter(user=target_user)
                else:
                    qs = Order.objects.select_related('user').filter(user=user)
            except User.DoesNotExist:
                return Order.objects.none()
        elif _is_staff_or_admin(user):
            qs = Order.objects.select_related('user').all()
        else:
            qs = Order.objects.select_related('user').filter(user=user)

        fulfillment = (self.request.GET.get('fulfillment') or '').strip().lower()
        if fulfillment and fulfillment in VALID_FULFILLMENT_STATUSES:
            qs = qs.filter(fulfillment=fulfillment)

        return qs.order_by('-created_at')

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        if serializer.is_valid():
            serializer.save(user=self.request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def _check_update_permissions(self, request, instance):
        user = request.user
        if _is_staff_or_admin(user):
            return None

        # Regular customers may only cancel their own pending order
        forbidden_fields = {
            'payment_status',
            'courier_provider',
            'tracking_number',
            'estimated_delivery',
            'assigned_staff_id',
            'assigned_staff_name',
        }
        if any(field in request.data for field in forbidden_fields):
            return Response(
                {'detail': 'Only staff and admin users can update order operations fields.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        if 'fulfillment' in request.data:
            new_fulfillment = request.data['fulfillment']
            if instance.fulfillment == 'pending' and new_fulfillment == 'cancelled':
                return None
            return Response(
                {'detail': 'Only staff and admin users can update fulfillment status. Clients can only cancel pending orders.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        return None

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        denied = self._check_update_permissions(request, instance)
        if denied is not None:
            return denied
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        denied = self._check_update_permissions(request, instance)
        if denied is not None:
            return denied
        return super().partial_update(request, *args, **kwargs)

    @action(detail=False, methods=['get'], url_path='analytics')
    def analytics(self, request):
        if not _is_staff_or_admin(request.user):
            return Response({'detail': 'Admin or staff access required.'}, status=status.HTTP_403_FORBIDDEN)

        orders = list(Order.objects.select_related('user').all().order_by('-created_at'))
        serialized = OrderSerializer(orders, many=True, context={'request': request}).data

        now = timezone.now()
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        seven_days_ago = now - timedelta(days=7)

        by_fulfillment = {code: 0 for code, _ in Order.FULFILLMENT_STATUS_CHOICES}
        by_payment = {code: 0 for code in VALID_PAYMENT_STATUSES}

        gross_revenue = 0.0
        paid_revenue = 0.0
        cod_pending_amount = 0.0
        discount_total = 0.0
        today_count = 0
        today_revenue = 0.0
        week_count = 0
        week_revenue = 0.0

        for obj, row in zip(orders, serialized):
            f_status = row.get('fulfillment') or 'pending'
            p_status = row.get('payment_status') or 'pending'
            total = float(row.get('total') or 0.0)
            discount = float(row.get('discount_amount') or 0.0)

            by_fulfillment[f_status] = by_fulfillment.get(f_status, 0) + 1
            by_payment[p_status] = by_payment.get(p_status, 0) + 1

            if f_status != 'cancelled':
                gross_revenue += total
                discount_total += discount
                if p_status == 'paid':
                    paid_revenue += total
                elif p_status == 'cod_pending':
                    cod_pending_amount += total

                if obj.created_at and obj.created_at >= today_start:
                    today_count += 1
                    today_revenue += total
                if obj.created_at and obj.created_at >= seven_days_ago:
                    week_count += 1
                    week_revenue += total

        non_cancelled = len(orders) - by_fulfillment.get('cancelled', 0)
        aov = round(gross_revenue / non_cancelled, 2) if non_cancelled > 0 else 0.0

        return Response({
            'total_orders': len(orders),
            'active_orders': (
                by_fulfillment.get('pending', 0)
                + by_fulfillment.get('confirmed', 0)
                + by_fulfillment.get('processing', 0)
            ),
            'gross_revenue_lkr': round(gross_revenue, 2),
            'paid_revenue_lkr': round(paid_revenue, 2),
            'cod_pending_lkr': round(cod_pending_amount, 2),
            'discount_total_lkr': round(discount_total, 2),
            'average_order_value_lkr': aov,
            'today_orders': today_count,
            'today_revenue_lkr': round(today_revenue, 2),
            'week_orders': week_count,
            'week_revenue_lkr': round(week_revenue, 2),
            'by_fulfillment': by_fulfillment,
            'by_payment': by_payment,
        })

    @action(detail=True, methods=['post'], url_path='add-note')
    def add_note(self, request, pk=None):
        if not _is_staff_or_admin(request.user):
            return Response({'detail': 'Admin or staff access required.'}, status=status.HTTP_403_FORBIDDEN)

        order = self.get_object()
        text = str(request.data.get('text') or '').strip()
        if not text:
            return Response({'error': 'Note text is required.'}, status=status.HTTP_400_BAD_REQUEST)

        billing = dict(order.billing_data if isinstance(order.billing_data, dict) else {})
        oms = _get_oms_dict(billing)
        notes = list(oms.get('internal_notes') or [])
        author = request.user.get_full_name().strip() or request.user.username

        note_entry = {
            'id': uuid.uuid4().hex[:10],
            'author': author,
            'text': text[:1000],
            'created_at': timezone.now().isoformat(),
        }
        notes.insert(0, note_entry)
        oms['internal_notes'] = notes[:50]
        _append_timeline(
            oms,
            event='note_added',
            actor=author,
            note=text[:140],
            status_val=order.fulfillment,
        )
        billing['_oms'] = oms
        order.billing_data = billing
        order.save(update_fields=['billing_data'])

        return Response(OrderSerializer(order, context={'request': request}).data)

    @action(detail=True, methods=['post'], url_path='dispatch')
    def dispatch_order(self, request, pk=None):
        if not _is_staff_or_admin(request.user):
            return Response({'detail': 'Admin or staff access required.'}, status=status.HTTP_403_FORBIDDEN)

        order = self.get_object()
        courier = str(request.data.get('courier_provider') or '').strip()
        tracking = str(request.data.get('tracking_number') or '').strip()
        eta = str(request.data.get('estimated_delivery') or '').strip()
        assigned_staff_id = request.data.get('assigned_staff_id')
        assigned_staff_name = str(request.data.get('assigned_staff_name') or '').strip()
        mark_shipped = request.data.get('mark_shipped', True)

        billing = dict(order.billing_data if isinstance(order.billing_data, dict) else {})
        oms = _get_oms_dict(billing)
        author = request.user.get_full_name().strip() or request.user.username

        if courier:
            oms['courier_provider'] = courier
        if tracking:
            oms['tracking_number'] = tracking
        if eta:
            oms['estimated_delivery'] = eta
        if assigned_staff_id is not None:
            oms['assigned_staff_id'] = assigned_staff_id
        if assigned_staff_name:
            oms['assigned_staff_name'] = assigned_staff_name

        if mark_shipped and order.fulfillment != 'delivered':
            order.fulfillment = 'shipped'

        details = [p for p in [courier, f"Tracking #{tracking}" if tracking else '', f"ETA {eta}" if eta else ''] if p]
        _append_timeline(
            oms,
            event='order_dispatched',
            actor=author,
            note=' · '.join(details) if details else 'Dispatched for delivery',
            status_val=order.fulfillment,
        )
        billing['_oms'] = oms
        order.billing_data = billing
        order.save(update_fields=['fulfillment', 'billing_data'])

        return Response(OrderSerializer(order, context={'request': request}).data)

    @action(detail=False, methods=['post'], url_path='bulk-update')
    def bulk_update(self, request):
        if not _is_staff_or_admin(request.user):
            return Response({'detail': 'Admin or staff access required.'}, status=status.HTTP_403_FORBIDDEN)

        order_ids = request.data.get('order_ids') or []
        new_fulfillment = (request.data.get('fulfillment') or '').strip().lower()
        new_payment_status = (request.data.get('payment_status') or '').strip().lower()

        if not isinstance(order_ids, list) or not order_ids:
            return Response({'error': 'Select at least one order.'}, status=status.HTTP_400_BAD_REQUEST)

        if not new_fulfillment and not new_payment_status:
            return Response(
                {'error': 'Provide a fulfillment status or payment status to update.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if new_fulfillment and new_fulfillment not in VALID_FULFILLMENT_STATUSES:
            return Response({'error': f"Invalid fulfillment status '{new_fulfillment}'."}, status=status.HTTP_400_BAD_REQUEST)

        if new_payment_status and new_payment_status not in VALID_PAYMENT_STATUSES:
            return Response({'error': f"Invalid payment status '{new_payment_status}'."}, status=status.HTTP_400_BAD_REQUEST)

        orders = list(Order.objects.filter(id__in=order_ids))
        if not orders:
            return Response({'error': 'No matching orders found.'}, status=status.HTTP_404_NOT_FOUND)

        actor = request.user.get_full_name().strip() or request.user.username
        updated_ids = []

        with transaction.atomic():
            for order in orders:
                billing = dict(order.billing_data if isinstance(order.billing_data, dict) else {})
                oms = _get_oms_dict(billing)
                changed = False

                if new_fulfillment and order.fulfillment != new_fulfillment:
                    old_f = order.fulfillment
                    order.fulfillment = new_fulfillment
                    _append_timeline(
                        oms,
                        event='bulk_fulfillment_updated',
                        actor=actor,
                        note=f"Bulk status change: {old_f} → {new_fulfillment}",
                        status_val=new_fulfillment,
                    )
                    if new_fulfillment == 'cancelled' and not new_payment_status and oms.get('payment_status') != 'refunded':
                        oms['payment_status'] = 'cancelled'
                    changed = True

                if new_payment_status:
                    old_p = oms.get('payment_status') or _default_payment_status(order)
                    if old_p != new_payment_status:
                        oms['payment_status'] = new_payment_status
                        _append_timeline(
                            oms,
                            event='bulk_payment_updated',
                            actor=actor,
                            note=f"Bulk payment change: {old_p} → {new_payment_status}",
                            status_val=new_payment_status,
                        )
                        changed = True

                if changed:
                    billing['_oms'] = oms
                    order.billing_data = billing
                    order.save(update_fields=['fulfillment', 'billing_data'])
                    updated_ids.append(order.id)

        return Response({
            'updated_count': len(updated_ids),
            'updated_ids': updated_ids,
        })
