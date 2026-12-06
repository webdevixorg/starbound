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


# Serializer for the Order model
class OrderSerializer(serializers.ModelSerializer):
    # Validate incoming order items on write; to_representation builds enriched output
    order_data = OrderItemSerializer(many=True, write_only=True)
    # User field is read-only and will be set automatically
    user = serializers.StringRelatedField(read_only=True)

    class Meta:
        model = Order
        list_serializer_class = OrderListSerializer
        # Fields included in serialization/deserialization
        fields = [
            'id',
            'user',                      # User who placed the order (read-only)
            'billing_data',              # Billing information (likely a JSON/dict field)
            'shipping_data',             # Shipping information (likely a JSON/dict field)
            'order_data',                # List of ordered items (product IDs + quantities)
            'selected_payment_method',   # Payment method chosen
            'coupon_code',               # Coupon applied if any
            'ship_to_different_address',# Boolean flag for shipping address
            'fulfillment',               # Fulfillment status
            'created_at',                # Timestamp of order creation
        ]
        read_only_fields = ['user', 'created_at']  # These fields cannot be set by clients

    def create(self, validated_data):
        # Pop out nested order items data before creating the order instance
        order_data = validated_data.pop('order_data')

        # Prepare order_data with just id and quantity (you can expand here if needed)
        order_data_with_prices = []
        for item in order_data:
            order_data_with_prices.append({
                'id': item['id'],
                'quantity': item['quantity'],
            })

        # Attach cleaned order_data back to validated_data for order creation
        validated_data['order_data'] = order_data_with_prices

        # Create and return the Order instance
        order = Order.objects.create(**validated_data)
        return order

    def to_representation(self, instance):
        # Get the default representation first
        representation = super().to_representation(instance)

        # Add user information if user exists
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

            order_data_with_details.append({
                'id': product_id,
                'quantity': quantity,
                'price': price,
                'name': name,
                'image_url': images_map.get(product_id),
            })

        representation['order_data'] = order_data_with_details
        return representation
