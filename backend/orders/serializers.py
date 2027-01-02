from rest_framework import serializers
from django.contrib.contenttypes.models import ContentType
from app.product.models import Product
from uploads.models import Image
from .models import Order


def _extract_order_item(item):
    """Normalize both current ({id, quantity}) and legacy ({product_id, qty}) order items."""
    if not isinstance(item, dict):
        return None, 1
    product_id = item.get('id')
    if product_id is None:
        product_id = item.get('product_id')
    quantity = item.get('quantity')
    if quantity is None:
        quantity = item.get('qty', 1)
    try:
        product_id = int(product_id) if product_id is not None else None
    except (TypeError, ValueError):
        product_id = None
    try:
        quantity = int(quantity)
    except (TypeError, ValueError):
        quantity = 1
    return product_id, quantity


def _prefetch_products_and_images(product_ids):
    """Fetch Products and primary Images in bulk to avoid N+1 queries and missing-product crashes."""
    clean_ids = {pid for pid in product_ids if pid is not None}
    if not clean_ids:
        return {}, {}

    products_map = {
        p.id: p for p in Product.objects.filter(id__in=clean_ids).only('id', 'title', 'price')
    }
    content_type = ContentType.objects.filter(model='product').first()
    images_map = {}
    if content_type is not None:
        for img in (
            Image.objects.filter(content_type=content_type, object_id__in=clean_ids)
            .order_by('object_id', 'order', 'id')
            .only('object_id', 'image_path', 'order')
        ):
            # Prefer order=1, otherwise first available image for that product
            if img.object_id not in images_map or img.order == 1:
                images_map[img.object_id] = img.image_path
    return products_map, images_map


class OrderListSerializer(serializers.ListSerializer):
    """Batch-fetches products and images once for the entire page of orders."""

    def to_representation(self, data):
        iterable = data.all() if hasattr(data, 'all') else data
        orders = list(iterable)
        product_ids = set()
        for order in orders:
            for item in (order.order_data or []):
                pid, _ = _extract_order_item(item)
                if pid is not None:
                    product_ids.add(pid)

        products_map, images_map = _prefetch_products_and_images(product_ids)
        self.child._prefetched_products = products_map
        self.child._prefetched_images = images_map
        try:
            return [self.child.to_representation(order) for order in orders]
        finally:
            self.child._prefetched_products = None
            self.child._prefetched_images = None


# Serializer for individual order items inside an order
class OrderItemSerializer(serializers.Serializer):
    id = serializers.IntegerField()        # Product ID
    quantity = serializers.IntegerField()  # Quantity ordered of this product


VALID_PAYMENT_STATUSES = {'pending', 'paid', 'cod_pending', 'failed', 'refunded', 'cancelled'}


def _default_payment_status(order: Order) -> str:
    method = (order.selected_payment_method or '').strip().lower()
    if order.fulfillment == 'cancelled':
        return 'cancelled'
    if order.fulfillment == 'delivered':
        return 'paid'
    if 'cod' in method or 'cash' in method:
        return 'cod_pending'
    return 'pending'


def _get_oms_dict(billing_data) -> dict:
    if isinstance(billing_data, dict) and isinstance(billing_data.get('_oms'), dict):
        return dict(billing_data['_oms'])
    return {}


def _append_timeline(oms: dict, event: str, actor: str, note: str = '', status_val: str = ''):
    from django.utils import timezone

    timeline = list(oms.get('timeline') or [])
    timeline.append({
        'event': event,
        'status': status_val,
        'actor': actor or 'System',
        'note': note,
        'timestamp': timezone.now().isoformat(),
    })
    oms['timeline'] = timeline[-50:]


# Serializer for the Order model
class OrderSerializer(serializers.ModelSerializer):
    # Validate incoming order items on write; to_representation builds enriched output
    order_data = OrderItemSerializer(many=True, write_only=True)
    # User field is read-only and will be set automatically
    user = serializers.StringRelatedField(read_only=True)
    # OMS writable fields stored in billing_data['_oms']
    payment_status = serializers.ChoiceField(
        choices=sorted(VALID_PAYMENT_STATUSES),
        required=False,
        write_only=True,
    )
    courier_provider = serializers.CharField(max_length=100, required=False, allow_blank=True, write_only=True)
    tracking_number = serializers.CharField(max_length=120, required=False, allow_blank=True, write_only=True)
    estimated_delivery = serializers.CharField(max_length=60, required=False, allow_blank=True, write_only=True)
    assigned_staff_id = serializers.IntegerField(required=False, allow_null=True, write_only=True)
    assigned_staff_name = serializers.CharField(max_length=160, required=False, allow_blank=True, write_only=True)
    notes = serializers.CharField(required=False, allow_blank=True, write_only=True)

    class Meta:
        model = Order
        list_serializer_class = OrderListSerializer
        fields = [
            'id',
            'user',
            'billing_data',
            'shipping_data',
            'order_data',
            'selected_payment_method',
            'coupon_code',
            'ship_to_different_address',
            'fulfillment',
            'created_at',
            'payment_status',
            'courier_provider',
            'tracking_number',
            'estimated_delivery',
            'assigned_staff_id',
            'assigned_staff_name',
            'notes',
        ]
        read_only_fields = ['user', 'created_at']

    def create(self, validated_data):
        from .pricing import evaluate_order_pricing

        # Pop out OMS write-only extras
        payment_status_input = validated_data.pop('payment_status', None)
        courier_provider = validated_data.pop('courier_provider', '')
        tracking_number = validated_data.pop('tracking_number', '')
        estimated_delivery = validated_data.pop('estimated_delivery', '')
        assigned_staff_id = validated_data.pop('assigned_staff_id', None)
        assigned_staff_name = validated_data.pop('assigned_staff_name', '')
        customer_notes = validated_data.pop('notes', '')

        order_data = validated_data.pop('order_data')

        order_data_with_prices = []
        for item in order_data:
            order_data_with_prices.append({
                'id': item['id'],
                'quantity': item['quantity'],
            })

        raw_code = (validated_data.get('coupon_code') or '').strip().upper()
        pricing = evaluate_order_pricing(
            cart_items=order_data_with_prices,
            promo_code=raw_code,
        )

        if raw_code and not pricing['valid']:
            raise serializers.ValidationError({
                'coupon_code': pricing['message'] or f"Promo code '{raw_code}' is invalid or inactive.",
            })

        validated_data['coupon_code'] = pricing['promo_code'] or None

        billing_data = dict(validated_data.get('billing_data') or {})
        billing_data['_pricing'] = {
            'subtotal': pricing['subtotal_lkr'],
            'discount_amount': pricing['discount_lkr'],
            'discount_label': pricing['applied_label'],
            'promo_code': pricing['promo_code'],
            'total': pricing['total_lkr'],
            'currency': 'LKR',
        }

        method = (validated_data.get('selected_payment_method') or '').strip().lower()
        initial_pay = payment_status_input or ('cod_pending' if ('cod' in method or 'cash' in method) else 'pending')
        oms = {
            'payment_status': initial_pay,
            'courier_provider': courier_provider,
            'tracking_number': tracking_number,
            'estimated_delivery': estimated_delivery,
            'assigned_staff_id': assigned_staff_id,
            'assigned_staff_name': assigned_staff_name,
            'customer_notes': customer_notes or str(billing_data.get('orderNotes') or ''),
            'internal_notes': [],
            'timeline': [],
        }
        actor = getattr(validated_data.get('user'), 'username', 'Customer')
        _append_timeline(
            oms,
            event='order_created',
            actor=actor,
            note=f"Order placed via {validated_data.get('selected_payment_method', 'checkout')}",
            status_val=validated_data.get('fulfillment', 'pending'),
        )
        from django.db import transaction

        with transaction.atomic():
            requested_qty_by_id = {}
            for item in order_data_with_prices:
                pid = item.get('id')
                qty = int(item.get('quantity') or 1)
                if pid is not None and qty > 0:
                    requested_qty_by_id[pid] = requested_qty_by_id.get(pid, 0) + qty

            locked_products = {
                p.id: p
                for p in Product.objects.select_for_update().filter(id__in=requested_qty_by_id.keys())
            }
            for pid, qty in requested_qty_by_id.items():
                product = locked_products.get(pid)
                if product is not None:
                    available = int(product.stock_quantity or 0)
                    if available < qty:
                        raise serializers.ValidationError({
                            'order_data': (
                                f"Insufficient stock for '{product.title}': "
                                f"requested {qty}, only {available} available."
                            ),
                        })

            for pid, qty in requested_qty_by_id.items():
                product = locked_products.get(pid)
                if product is not None:
                    product.stock_quantity = max(0, int(product.stock_quantity or 0) - qty)
                    product.save(update_fields=['stock_quantity'])

            oms['inventory_reserved'] = True
            billing_data['_oms'] = oms
            validated_data['billing_data'] = billing_data
            validated_data['order_data'] = order_data_with_prices

            order = Order.objects.create(**validated_data)
        return order

    def update(self, instance, validated_data):
        request = self.context.get('request')
        actor = getattr(getattr(request, 'user', None), 'username', 'Admin')

        payment_status = validated_data.pop('payment_status', None)
        courier_provider = validated_data.pop('courier_provider', None)
        tracking_number = validated_data.pop('tracking_number', None)
        estimated_delivery = validated_data.pop('estimated_delivery', None)
        assigned_staff_id = validated_data.pop('assigned_staff_id', None)
        assigned_staff_name = validated_data.pop('assigned_staff_name', None)
        customer_notes = validated_data.pop('notes', None)

        old_fulfillment = instance.fulfillment
        billing_data = dict(instance.billing_data if isinstance(instance.billing_data, dict) else {})

        # Preserve internal _pricing and _oms if billing_data was passed in payload
        incoming_billing = validated_data.pop('billing_data', None)
        if isinstance(incoming_billing, dict):
            existing_pricing = billing_data.get('_pricing')
            existing_oms = billing_data.get('_oms')
            billing_data.update(incoming_billing)
            if existing_pricing is not None:
                billing_data['_pricing'] = existing_pricing
            if existing_oms is not None:
                billing_data['_oms'] = existing_oms

        oms = _get_oms_dict(billing_data)
        oms_changed = False

        if 'fulfillment' in validated_data and validated_data['fulfillment'] != old_fulfillment:
            new_f = validated_data['fulfillment']
            _append_timeline(
                oms,
                event='fulfillment_updated',
                actor=actor,
                note=f"Status changed from {old_fulfillment} to {new_f}",
                status_val=new_f,
            )
            if new_f == 'cancelled' and payment_status is None and oms.get('payment_status') != 'refunded':
                oms['payment_status'] = 'cancelled'
            if (
                new_f == 'cancelled'
                and oms.get('inventory_reserved')
                and not oms.get('inventory_restocked')
            ):
                from django.db import transaction
                with transaction.atomic():
                    for item in (instance.order_data or []):
                        if isinstance(item, dict) and item.get('id') is not None:
                            qty = int(item.get('quantity') or 0)
                            if qty > 0:
                                prod = Product.objects.select_for_update().filter(id=item['id']).first()
                                if prod is not None:
                                    prod.stock_quantity = int(prod.stock_quantity or 0) + qty
                                    prod.save(update_fields=['stock_quantity'])
                oms['inventory_restocked'] = True
            oms_changed = True

        if payment_status is not None and payment_status != oms.get('payment_status'):
            prev_p = oms.get('payment_status') or _default_payment_status(instance)
            oms['payment_status'] = payment_status
            _append_timeline(
                oms,
                event='payment_updated',
                actor=actor,
                note=f"Payment status changed from {prev_p} to {payment_status}",
                status_val=payment_status,
            )
            oms_changed = True

        if courier_provider is not None:
            oms['courier_provider'] = courier_provider.strip()
            oms_changed = True

        if tracking_number is not None:
            cleaned_tracking = tracking_number.strip()
            if cleaned_tracking != (oms.get('tracking_number') or ''):
                oms['tracking_number'] = cleaned_tracking
                _append_timeline(
                    oms,
                    event='tracking_updated',
                    actor=actor,
                    note=f"Tracking set to {cleaned_tracking or 'cleared'}"
                    + (f" ({oms.get('courier_provider')})" if oms.get('courier_provider') else ''),
                    status_val=validated_data.get('fulfillment', instance.fulfillment),
                )
            oms_changed = True

        if estimated_delivery is not None:
            oms['estimated_delivery'] = estimated_delivery.strip()
            oms_changed = True

        if assigned_staff_id is not None or assigned_staff_name is not None:
            if assigned_staff_id is not None:
                oms['assigned_staff_id'] = assigned_staff_id
            if assigned_staff_name is not None:
                oms['assigned_staff_name'] = assigned_staff_name.strip()
            oms_changed = True

        if customer_notes is not None:
            oms['customer_notes'] = customer_notes
            oms_changed = True

        if oms_changed or incoming_billing is not None:
            billing_data['_oms'] = oms
            instance.billing_data = billing_data

        for attr, val in validated_data.items():
            setattr(instance, attr, val)

        instance.save()
        return instance

    def to_representation(self, instance):
        representation = super().to_representation(instance)
        representation['order_number'] = f"LGV-{instance.id:05d}"

        if instance.user:
            representation['user_info'] = {
                'id': instance.user.id,
                'username': instance.user.username,
                'first_name': instance.user.first_name,
                'last_name': instance.user.last_name,
                'email': instance.user.email,
            }

        raw_items = instance.order_data if isinstance(instance.order_data, list) else []
        products_map = getattr(self, '_prefetched_products', None)
        images_map = getattr(self, '_prefetched_images', None)

        if products_map is None or images_map is None:
            pids = [_extract_order_item(item)[0] for item in raw_items]
            products_map, images_map = _prefetch_products_and_images(pids)

        order_data_with_details = []
        computed_subtotal = 0.0
        for item in raw_items:
            product_id, quantity = _extract_order_item(item)
            if product_id is None:
                continue

            product = products_map.get(product_id)
            if product is not None:
                price = float(product.price) if product.price is not None else 0.0
                name = product.title
            else:
                raw_price = item.get('price', 0) if isinstance(item, dict) else 0
                try:
                    price = float(raw_price or 0)
                except (TypeError, ValueError):
                    price = 0.0
                name = (item.get('name') if isinstance(item, dict) else None) or f'Product #{product_id}'

            computed_subtotal += price * quantity
            order_data_with_details.append({
                'id': product_id,
                'quantity': quantity,
                'price': price,
                'name': name,
                'image_url': images_map.get(product_id),
            })

        representation['order_data'] = order_data_with_details

        billing = instance.billing_data if isinstance(instance.billing_data, dict) else {}
        stored_pricing = billing.get('_pricing') if isinstance(billing.get('_pricing'), dict) else None
        if stored_pricing is not None:
            representation['subtotal'] = float(stored_pricing.get('subtotal', computed_subtotal))
            representation['discount_amount'] = float(stored_pricing.get('discount_amount', 0.0))
            representation['discount_label'] = stored_pricing.get('discount_label', '')
            representation['total'] = float(stored_pricing.get('total', computed_subtotal))
        else:
            representation['subtotal'] = round(computed_subtotal, 2)
            representation['discount_amount'] = 0.0
            representation['discount_label'] = ''
            representation['total'] = round(computed_subtotal, 2)

        oms = _get_oms_dict(billing)
        representation['payment_status'] = oms.get('payment_status') or _default_payment_status(instance)
        representation['courier_provider'] = oms.get('courier_provider', '')
        representation['tracking_number'] = oms.get('tracking_number', '')
        representation['estimated_delivery'] = oms.get('estimated_delivery', '')
        representation['assigned_staff_id'] = oms.get('assigned_staff_id')
        representation['assigned_staff_name'] = oms.get('assigned_staff_name', '')
        representation['notes'] = oms.get('customer_notes', '')
        representation['internal_notes'] = oms.get('internal_notes', [])
        representation['timeline'] = oms.get('timeline') or [
            {
                'event': 'order_created',
                'status': instance.fulfillment,
                'actor': getattr(instance.user, 'username', 'Customer') if instance.user else 'Customer',
                'note': f"Order placed via {instance.selected_payment_method}",
                'timestamp': instance.created_at.isoformat() if instance.created_at else '',
            }
        ]

        return representation

