from rest_framework import viewsets, generics, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated, IsAuthenticatedOrReadOnly, AllowAny
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework.exceptions import PermissionDenied, NotFound, ValidationError
from rest_framework.views import APIView
from django.db.models import Sum, IntegerField, Q
from django.shortcuts import get_object_or_404
from django.contrib.auth.models import AnonymousUser

from locations.models import Location
from categories.models import Category
from .models import Product
from .serializers import ProductSerializer
import logging
from django.utils.decorators import method_decorator
from django.views.decorators.cache import cache_page

logger = logging.getLogger(__name__)

class ProductPagination(PageNumberPagination):
    page_size_query_param = 'pageSize'
    page_query_param = 'page'
    max_page_size = 100
    page_size = 12

    def get_page_size(self, request):
        if self.page_size_query_param not in request.query_params and 'limit' in request.query_params:
            try:
                limit_val = int(request.query_params['limit'])
                if limit_val > 0:
                    return min(limit_val, self.max_page_size)
            except (ValueError, TypeError):
                pass
        return super().get_page_size(request)

class FrontendProductView(viewsets.ReadOnlyModelViewSet):
    """
    Frontend public view for products - READ ONLY ACCESS
    Handles public product display, search, filtering
    No authentication required
    """
    serializer_class = ProductSerializer
    pagination_class = ProductPagination
    lookup_field = 'slug'
    permission_classes = [AllowAny]
    
    def get_queryset(self):
        """
        Return only active/published products for public frontend
        """
        queryset = Product.objects.select_related(
            'user',
            'location',
            'brand',
            'brand__parent',
            'brand__parent__parent',
            'model',
            'model__parent',
            'model__parent__parent',
        ).prefetch_related(
            'categories',
            'images',
            'compatible_vehicles',
            'compatible_vehicles__parent',
            'compatible_vehicles__parent__parent',
        ).filter(
            status__in=['published']
        ).order_by('-created_at')
        
        # Search / Query functionality
        search = self.request.GET.get('query', '').strip() or self.request.GET.get('search', '').strip()
        if search:
            queryset = queryset.filter(
                Q(title__icontains=search) | 
                Q(description__icontains=search) |
                Q(short_description__icontains=search) | 
                Q(additional_info__icontains=search)
            )
        
        # Category filtering: supports slug, name, or integer ID across singular/plural params.
        # When subcategory/subcategories is provided alongside a parent category, narrow strictly to subcategory.
        sub_tokens = []
        for param in ('subcategory', 'subcategories'):
            raw_val = self.request.GET.get(param, '').strip()
            if raw_val:
                for piece in raw_val.split(','):
                    cleaned = piece.strip()
                    if cleaned:
                        sub_tokens.append(cleaned)

        category_tokens = sub_tokens
        if not category_tokens:
            for param in ('category', 'categories'):
                raw_val = self.request.GET.get(param, '').strip()
                if raw_val:
                    for piece in raw_val.split(','):
                        cleaned = piece.strip()
                        if cleaned:
                            category_tokens.append(cleaned)

        if category_tokens:
            cat_q = Q()
            for token in category_tokens:
                if token.isdigit():
                    cat_q |= Q(id=int(token))
                else:
                    # Match exact slug, slug without trailing whitespace, name, or slug start
                    cat_q |= (
                        Q(slug__iexact=token) |
                        Q(slug__iexact=f"{token} ") |
                        Q(slug__iexact=f"{token}  ") |
                        Q(slug__istartswith=token) |
                        Q(name__iexact=token)
                    )
            matched_cats = Category.objects.filter(cat_q)
            if not matched_cats.exists():
                return queryset.none()

            cat_ids = set(matched_cats.values_list('id', flat=True))
            # Include child and grandchild categories so parent category queries include all subcategory products
            child_ids = set(Category.objects.filter(parent_id__in=cat_ids).values_list('id', flat=True))
            grandchild_ids = set(Category.objects.filter(parent_id__in=child_ids).values_list('id', flat=True))
            all_cat_ids = cat_ids | child_ids | grandchild_ids
            queryset = queryset.filter(categories__id__in=all_cat_ids)
        
        # Location filtering: supports integer ID or name across singular/plural params
        location_tokens = []
        for param in ('location', 'locations', 'sublocation', 'sublocations'):
            raw_val = self.request.GET.get(param, '').strip()
            if raw_val:
                for piece in raw_val.split(','):
                    cleaned = piece.strip()
                    if cleaned:
                        location_tokens.append(cleaned)

        if location_tokens:
            loc_q = Q()
            for token in location_tokens:
                if token.isdigit():
                    loc_q |= Q(id=int(token))
                else:
                    name_from_slug = token.replace('-', ' ')
                    loc_q |= Q(name__iexact=token) | Q(name__iexact=name_from_slug)
            matched_locs = Location.objects.filter(loc_q)
            if not matched_locs.exists():
                return queryset.none()

            loc_ids = set(matched_locs.values_list('id', flat=True))
            child_loc_ids = set(Location.objects.filter(parent_id__in=loc_ids).values_list('id', flat=True))
            queryset = queryset.filter(location_id__in=loc_ids | child_loc_ids)
        
        # Price filtering
        price_min = self.request.GET.get('minPrice', '')
        if price_min:
            try:
                queryset = queryset.filter(price__gte=float(price_min))
            except ValueError:
                raise ValidationError({"minPrice": "Invalid price format. Must be a number."})
        
        price_max = self.request.GET.get('maxPrice', '')
        if price_max:
            try:
                queryset = queryset.filter(price__lte=float(price_max))
            except ValueError:
                raise ValidationError({"maxPrice": "Invalid price format. Must be a number."})
        
        # Ordering (default: latest to oldest, deterministic tie-breaker by id)
        order_by = self.request.GET.get('orderBy', '').strip()
        allowed_order_map = {
            '-created_at': ('-created_at', '-id'),
            'created_at': ('created_at', 'id'),
            'price': ('price', '-id'),
            '-price': ('-price', '-id'),
            'title': ('title', '-id'),
            '-title': ('-title', '-id'),
            'name': ('title', '-id'),
            '-name': ('-title', '-id'),
            '-id': ('-id',),
        }
        order_fields = allowed_order_map.get(order_by, ('-created_at', '-id'))
        queryset = queryset.order_by(*order_fields)
        
        # Content type filtering
        content_type_id = self.request.GET.get('content_type_id', '')
        if content_type_id:
            try:
                content_type_id_int = int(content_type_id)
                queryset = queryset.filter(content_type_id=content_type_id_int)
            except ValueError:
                raise ValidationError({"content_type_id": "Invalid content type ID. Must be an integer."})
        
        # Vehicle Fitment Filtering (brand / model):
        # Match products linked to this vehicle (brand/model FK, compatible_vehicles M2M, or title)
        # AND always include universal Car Care & Detailing items since they fit every vehicle.
        brand_name = self.request.GET.get('brand', '').strip()
        model_name = self.request.GET.get('model', '').strip()
        if brand_name or model_name:
            clean_model = model_name.split('(')[0].strip() if model_name else ''

            vehicle_q = Q()
            if brand_name:
                vehicle_q &= (
                    Q(brand__name__iexact=brand_name) |
                    Q(compatible_vehicles__name__icontains=brand_name) |
                    Q(compatible_vehicles__parent__name__icontains=brand_name) |
                    Q(compatible_vehicles__parent__parent__name__icontains=brand_name) |
                    Q(title__icontains=brand_name)
                )
            if clean_model:
                vehicle_q &= (
                    Q(model__name__iexact=model_name) |
                    Q(model__name__icontains=clean_model) |
                    Q(compatible_vehicles__name__icontains=clean_model) |
                    Q(compatible_vehicles__parent__name__icontains=clean_model) |
                    Q(title__icontains=clean_model)
                )

            # Resolve all Car Care & Detailing category IDs (including children/grandchildren)
            car_care_cat_q = (
                Q(slug__icontains='car-care') |
                Q(slug__icontains='detailing') |
                Q(slug__icontains='ceramic-coating') |
                Q(slug__icontains='interior-care') |
                Q(slug__icontains='microfiber') |
                Q(slug__icontains='wash-wax') |
                Q(slug__icontains='air-freshener') |
                Q(slug__icontains='glass-headlight') |
                Q(slug__icontains='brake-cleaner') |
                Q(slug__icontains='jump-starter') |
                Q(slug__icontains='in-car-tech') |
                Q(slug__icontains='mats-steering') |
                Q(name__icontains='car care') |
                Q(name__icontains='detailing')
            )
            car_care_root_ids = set(Category.objects.filter(car_care_cat_q).values_list('id', flat=True))
            car_care_child_ids = set(Category.objects.filter(parent_id__in=car_care_root_ids).values_list('id', flat=True)) if car_care_root_ids else set()
            car_care_grand_ids = set(Category.objects.filter(parent_id__in=car_care_child_ids).values_list('id', flat=True)) if car_care_child_ids else set()
            all_car_care_ids = car_care_root_ids | car_care_child_ids | car_care_grand_ids

            universal_q = Q()
            if all_car_care_ids:
                universal_q |= Q(categories__id__in=all_car_care_ids)
            title_care_q = Q()
            for kw in (
                'car care', 'detailing', 'shampoo', 'snow foam', 'car wax',
                'wash & wax', 'ceramic coating', 'microfiber', 'interior cleaner',
                'tyre shine', 'tire shine', 'wheel cleaner', 'glass cleaner',
                'air freshener', 'dashboard polish', 'leather care',
                'rain repellent', 'headlight restorer', 'universal',
            ):
                title_care_q |= Q(title__icontains=kw)
            # Never treat explicit vehicle-specific replacement parts as universal via title keyword alone
            non_universal_part_q = (
                Q(title__icontains='brake pad') |
                Q(title__icontains='oil filter') |
                Q(title__icontains='air filter') |
                Q(title__icontains='cabin filter') |
                Q(title__icontains='spark plug') |
                Q(title__icontains='ignition coil') |
                Q(title__icontains='wiper') |
                Q(title__icontains='door visor') |
                Q(title__icontains='fog lamp')
            )
            universal_q |= (title_care_q & ~non_universal_part_q)

            queryset = queryset.filter(vehicle_q | universal_q)

        # Pre-set filters (on_sale, featured, new_arrivals)
        filter_param = self.request.GET.get('filter', '').strip().lower()
        if filter_param in ('on_sale', 'sale'):
            queryset = queryset.filter(sale_price__isnull=False).exclude(sale_price__exact=0)
        elif filter_param == 'featured':
            queryset = queryset.filter(is_featured=True)
        elif filter_param in ('new_arrival', 'new_arrivals', 'new'):
            from django.utils.timezone import now
            from datetime import timedelta
            queryset = queryset.filter(created_at__gte=now() - timedelta(days=14))
        
        return queryset.distinct()

    @method_decorator(cache_page(60 * 15))
    @action(detail=False, methods=['get'])
    def latest(self, request):
        """
        Get latest active/published products - PUBLIC ACCESS
        """
        try:
            count = request.GET.get('count', 10)
            try:
                count = int(count)
                count = min(count, 50)  # Limit maximum count
            except ValueError:
                count = 10

            # Do NOT pre-slice the queryset before paginating.
            # Slicing a queryset and then calling paginate_queryset() causes Django to
            # raise AssertionError ("Cannot reorder a query once a slice has been taken")
            # because the paginator tries to apply another slice internally.
            queryset = self.get_queryset()

            # Use a fresh paginator instance if pagination is configured
            if self.pagination_class is not None:
                paginator = self.pagination_class()
                if hasattr(paginator, 'page_size'):
                    setattr(paginator, 'page_size', count)
                    page = paginator.paginate_queryset(queryset, request, view=self)
                    if page is not None:
                        serializer = self.get_serializer(
                            page, many=True,
                            context={'request': request, 'truncate': True}
                        )
                        return paginator.get_paginated_response(serializer.data)

            # Fallback: paginator not configured or lacks page_size – limit and return directly
            serializer = self.get_serializer(
                queryset[:count], many=True,
                context={'request': request, 'truncate': True}
            )
            return Response({'results': list(serializer.data), 'count': count})

        except Exception as e:
            logger.error(f"Error fetching latest products: {e}")
            return Response(
                {'error': 'Failed to fetch latest products'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @method_decorator(cache_page(60 * 15))
    @action(detail=False, methods=['get'])
    def popular(self, request):
        """
        Get popular published products - PUBLIC ACCESS
        """
        try:
            count_param = request.GET.get('count')
            queryset = self.get_queryset().order_by('-review_count', '-avg_rating', 'id')

            if count_param:
                try:
                    count = max(1, min(int(count_param), 50))
                except ValueError:
                    count = 12
                if self.pagination_class is not None:
                    paginator = self.pagination_class()
                    if hasattr(paginator, 'page_size'):
                        setattr(paginator, 'page_size', count)
                        page = paginator.paginate_queryset(queryset, request, view=self)
                        if page is not None:
                            serializer = self.get_serializer(
                                page, many=True,
                                context={'request': request, 'truncate': True}
                            )
                            return paginator.get_paginated_response(serializer.data)

            page = self.paginate_queryset(queryset)
            if page is not None:
                serializer = self.get_serializer(
                    page, many=True,
                    context={'request': request, 'truncate': True}
                )
                return self.get_paginated_response(serializer.data)

            serializer = self.get_serializer(
                queryset, many=True,
                context={'request': request, 'truncate': True}
            )
            return Response(serializer.data)
            
        except Exception as e:
            logger.error(f"Error fetching popular products: {e}")
            return Response(
                {'error': 'Failed to fetch popular products'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


    @method_decorator(cache_page(60 * 15))
    @action(detail=False, methods=['get'])
    def featured(self, request):
        """
        Get featured / best-selling products - PUBLIC ACCESS
        """
        from django.utils.timezone import now
        from datetime import timedelta

        try:
            count = int(request.GET.get('count', 12))
            count = max(1, min(count, 50))
        except ValueError:
            count = 12

        recent_threshold = now() - timedelta(days=14)

        featured_products = self.get_queryset().filter(
            Q(is_featured=True) |
            Q(created_at__gte=recent_threshold) |
            Q(avg_rating__gte=4.5, review_count__gte=5) |
            Q(sale_price__isnull=False, sale_price__gt=0)
        )
        
        # Brand filtering
        brand_name = request.GET.get('brand', '')
        if brand_name:
            featured_products = featured_products.filter(brand__name__iexact=brand_name)
                
        # Model filtering
        model_name = request.GET.get('model', '')
        if model_name:
            featured_products = featured_products.filter(model__name__iexact=model_name)

        # Prioritize featured, reviewed, and high-value items so this list differs from pure latest arrivals
        featured_products = featured_products.order_by(
            '-is_featured', '-review_count', '-avg_rating', '-price', 'id'
        )[:count]

        serializer = self.get_serializer(
            featured_products, many=True, context={'request': request}
        )
        return Response(serializer.data)


    @method_decorator(cache_page(60 * 15))
    @action(detail=False, methods=['get'])
    def by_category(self, request):
        """
        Get products by category - PUBLIC ACCESS
        """
        try:
            category_id = request.GET.get('category_id')
            if not category_id:
                return Response(
                    {'error': 'category_id parameter is required'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            queryset = self.get_queryset().filter(categories__id=category_id)
            
            page = self.paginate_queryset(queryset)
            if page is not None:
                serializer = self.get_serializer(page, many=True)
                return self.get_paginated_response(serializer.data)
            
            serializer = self.get_serializer(queryset, many=True)
            return Response(serializer.data)
            
        except Exception as e:
            logger.error(f"Error fetching products by category: {e}")
            return Response(
                {'error': 'Failed to fetch products by category'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @method_decorator(cache_page(60 * 15))
    @action(detail=False, methods=['get'])
    def by_location(self, request):
        """
        Get products by location - PUBLIC ACCESS
        """
        try:
            location_id = request.GET.get('location_id')
            if not location_id:
                return Response(
                    {'error': 'location_id parameter is required'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            queryset = self.get_queryset().filter(location_id=location_id)
            
            page = self.paginate_queryset(queryset)
            if page is not None:
                serializer = self.get_serializer(page, many=True)
                return self.get_paginated_response(serializer.data)
            
            serializer = self.get_serializer(queryset, many=True)
            return Response(serializer.data)
            
        except Exception as e:
            logger.error(f"Error fetching products by location: {e}")
            return Response(
                {'error': 'Failed to fetch products by location'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=False, methods=['get'])
    def price_range(self, request):
        """
        Get products within price range - PUBLIC ACCESS
        """
        try:
            min_price = request.GET.get('min_price')
            max_price = request.GET.get('max_price')
            
            if not min_price and not max_price:
                return Response(
                    {'error': 'min_price or max_price parameter is required'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            queryset = self.get_queryset()
            
            if min_price:
                try:
                    queryset = queryset.filter(price__gte=float(min_price))
                except ValueError:
                    return Response(
                        {'error': 'Invalid min_price value'}, 
                        status=status.HTTP_400_BAD_REQUEST
                    )
            
            if max_price:
                try:
                    queryset = queryset.filter(price__lte=float(max_price))
                except ValueError:
                    return Response(
                        {'error': 'Invalid max_price value'}, 
                        status=status.HTTP_400_BAD_REQUEST
                    )
            
            page = self.paginate_queryset(queryset)
            if page is not None:
                serializer = self.get_serializer(page, many=True)
                return self.get_paginated_response(serializer.data)
            
            serializer = self.get_serializer(queryset, many=True)
            return Response(serializer.data)
            
        except Exception as e:
            logger.error(f"Error fetching products by price range: {e}")
            return Response(
                {'error': 'Failed to fetch products by price range'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


import logging
logger = logging.getLogger(__name__)

class ProfileProductView(viewsets.ModelViewSet):
    def update(self, request, *args, **kwargs):
        print('=== PUT REQUEST RECEIVED ===')
        print('REQUEST DATA:', request.data)
        try:
            return super().update(request, *args, **kwargs)
        except Exception as e:
            from rest_framework.exceptions import ValidationError
            if isinstance(e, ValidationError):
                print('VALIDATION ERRORS:', e.detail)
            print('EXCEPTION:', str(e))
            raise

    """
    Profile/Dashboard view for authenticated users to manage their products
    Full CRUD access with ownership checks
    Authentication required for all operations
    """
    serializer_class = ProductSerializer
    pagination_class = ProductPagination
    lookup_field = 'slug'
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def _check_ownership(self, product, user):
        """
        Check if the user owns the product or has staff/admin privileges
        Returns True if user can modify the product, False otherwise
        """
        if isinstance(user, AnonymousUser):
            logger.debug("Anonymous user attempted to access product ownership check")
            return False
        
        # Staff and superusers can modify any product
        if user.is_staff or user.is_superuser:
            logger.debug(f"Staff/Superuser {user.id} ({user.username}) granted access to product {product.id}")
            return True
        
        # Check regular user ownership based on your database schema
        # Your schema shows user_id field, so check that first
        try:
            if hasattr(product, 'user') and product.user:
                is_owner = product.user == user
                logger.debug(f"Ownership check via 'user' field: {is_owner} for user {user.id} on product {product.id}")
                return is_owner
            elif hasattr(product, 'user_id') and product.user_id:
                is_owner = product.user_id == user.id
                logger.debug(f"Ownership check via 'user_id' field: {is_owner} for user {user.id} on product {product.id}")
                return is_owner
            elif hasattr(product, 'author') and product.author:
                is_owner = product.author == user
                logger.debug(f"Ownership check via 'author' field: {is_owner} for user {user.id} on product {product.id}")
                return is_owner
            elif hasattr(product, 'created_by') and product.created_by:
                is_owner = product.created_by == user
                logger.debug(f"Ownership check via 'created_by' field: {is_owner} for user {user.id} on product {product.id}")
                return is_owner
            else:
                logger.warning(f"No ownership field found on product {product.id} for user {user.id}")
                return False
                
        except Exception as e:
            logger.error(f"Error checking ownership for product {product.id} and user {user.id}: {e}")
            return False
    
    def _get_user_field(self):
        """
        Determine the user field name for the Product model based on your schema
        """
        # Based on your database schema, you have user_id field
        if hasattr(Product, 'user'):
            return 'user'
        elif hasattr(Product, 'user_id'):
            return 'user'  # Django ORM uses 'user' for user_id foreign key
        elif hasattr(Product, 'author'):
            return 'author'
        elif hasattr(Product, 'created_by'):
            return 'created_by'
        else:
            return 'user'  # fallback - this should work with your schema

    def get_queryset(self):
        """
        Return user's products with optional status filtering
        """
        user = self.request.user
        status_filter = self.request.GET.get("status")
        
        if not user.is_authenticated:
            return Product.objects.none()
        
        if getattr(user, 'is_staff', False) or getattr(user, 'is_superuser', False):
            # Staff and admin users can see all products
            queryset = Product.objects.select_related(
                'user', 'location', 'brand', 'model'
            ).prefetch_related(
                'categories', 'images'
            ).all()
        else:
            # Regular users see only their own products
            user_field = self._get_user_field()
            queryset = Product.objects.select_related(
                'user', 'location', 'brand', 'model'
            ).prefetch_related(
                'categories', 'images'
            ).filter(**{user_field: user})
        
        # Apply status filter if provided (for both admin/staff and regular users)
        if status_filter:
            status_mapping = {
                'published': 'published',
                'active': 'active',
                'draft': 'draft', 
                'deleted': 'deleted',
                'archived': 'archived'
            }
            normalized_status = status_mapping.get(status_filter.lower(), status_filter.lower())
            queryset = queryset.filter(status=normalized_status)
        
        return queryset.order_by('-created_at')

    def get_object(self):
        """
        Override to handle both slug and id lookups
        """
        queryset = self.filter_queryset(self.get_queryset())
        
        # Check if we're using ID lookup (from URL parameter)
        if 'id' in self.kwargs:
            # ID-based lookup
            filter_kwargs = {'id': self.kwargs['id']}
        elif self.lookup_field in self.kwargs:
            # Slug-based lookup  
            filter_kwargs = {self.lookup_field: self.kwargs[self.lookup_field]}
        else:
            raise AttributeError("No valid lookup parameter found")

        try:
            obj = queryset.get(**filter_kwargs)
        except Product.DoesNotExist:
            from django.http import Http404
            raise Http404("Product not found")
        
        # May raise a permission denied
        self.check_object_permissions(self.request, obj)
        
        return obj

    def create(self, request, *args, **kwargs):
        """
        Create a new product - AUTHENTICATED ONLY
        """
        print('INCOMING DATA:', request.data)
        try:
            # Set the user field automatically
            mutable_data = request.data.copy()
            user_field = self._get_user_field()
            mutable_data[user_field] = request.user.id
            
            # Set default status if not provided
            if 'status' not in mutable_data:
                mutable_data['status'] = 'Draft'
            
            serializer = self.get_serializer(data=mutable_data)
            if serializer.is_valid():
                product = serializer.save()
                logger.info(f"User {request.user.id} created product {product.id}")
                return Response(serializer.data, status=status.HTTP_201_CREATED)
            
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
            
        except Exception as e:
            logger.error(f"Error creating product: {e}")
            return Response(
                {'error': 'Failed to create product', 'details': str(e)}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    def update(self, request, *args, **kwargs):
        """
        Update a product - AUTHENTICATED ONLY + OWNERSHIP CHECK
        """
        try:
            product = self.get_object()
            
            # Check ownership
            if not self._check_ownership(product, request.user):
                logger.warning(f"User {request.user.id} attempted to update product {product.id} without permission")
                return Response(
                    {'error': 'Permission denied. You can only update your own products.'}, 
                    status=status.HTTP_403_FORBIDDEN
                )
            
            mutable_data = request.data.copy()
            user_field = self._get_user_field()
            if user_field in mutable_data and (not mutable_data[user_field] or mutable_data[user_field] == ''):
                mutable_data[user_field] = product.user_id if getattr(product, 'user_id', None) else request.user.id
            elif user_field not in mutable_data:
                mutable_data[user_field] = product.user_id if getattr(product, 'user_id', None) else request.user.id

            partial = kwargs.pop('partial', True)
            serializer = self.get_serializer(product, data=mutable_data, partial=partial)
            
            if serializer.is_valid():
                updated_product = serializer.save()
                logger.info(f"User {request.user.id} updated product {product.id}")
                return Response(serializer.data)
            
            logger.error(f"Product update validation errors: {serializer.errors}")
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
            
        except Exception as e:
            logger.error(f"Error updating product: {e}")
            return Response(
                {'error': 'Failed to update product', 'details': str(e)}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    def destroy(self, request, *args, **kwargs):
        """
        Soft delete (move to trash) - AUTHENTICATED ONLY + OWNERSHIP CHECK
        """
        try:
            product = self.get_object()
            
            # Check ownership
            if not self._check_ownership(product, request.user):
                logger.warning(f"User {request.user.id} attempted to delete product {product.id} without permission")
                return Response(
                    {'error': 'Permission denied. You can only delete your own products.'}, 
                    status=status.HTTP_403_FORBIDDEN
                )
            
            # Soft delete - move to trash
            old_status = product.status
            product.status = 'Deleted'
            product.save()
            
            logger.info(f"User {request.user.id} moved product {product.id} to trash (was {old_status})")
            
            return Response({
                'message': 'Product moved to trash successfully',
                'previous_status': old_status
            }, status=status.HTTP_200_OK)
            
        except Exception as e:
            logger.error(f"Error moving product to trash: {e}")
            return Response(
                {'error': 'Failed to move product to trash', 'details': str(e)}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['patch'])
    def change_status(self, request, slug=None):
        """
        Change product status - AUTHENTICATED ONLY + OWNERSHIP CHECK
        """
        try:
            product = self.get_object()
            
            # Check ownership
            if not self._check_ownership(product, request.user):
                logger.warning(f"User {request.user.id} attempted to change status of product {product.id} without permission")
                return Response(
                    {'error': 'Permission denied. You can only modify your own products.'}, 
                    status=status.HTTP_403_FORBIDDEN
                )
            
            new_status = request.data.get('status')
            valid_statuses = ['deleted', 'published', 'archived', 'draft']
            
            if new_status not in valid_statuses:
                return Response(
                    {'error': f'Invalid status. Valid options: {valid_statuses}'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )

            old_status = product.status
            product.status = new_status
            product.save()
            
            logger.info(f"User {request.user.id} changed product {product.id} status from {old_status} to {new_status}")

            return Response({
                'message': f'Product status changed to {new_status.lower()}',
                'old_status': old_status,
                'new_status': new_status
            }, status=status.HTTP_200_OK)
            
        except Exception as e:
            logger.error(f"Error changing product status: {e}")
            return Response(
                {'error': 'Internal server error', 'details': str(e)}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['delete'])
    def permanent_delete(self, request, slug=None):
        """
        Permanently delete a product - AUTHENTICATED ONLY + OWNERSHIP CHECK
        Only works on products that are already in trash (Deleted status)
        """
        try:
            product = self.get_object()
            
            # Check ownership
            if not self._check_ownership(product, request.user):
                logger.warning(f"User {request.user.id} attempted to permanently delete product {product.id} without permission")
                return Response(
                    {'error': 'Permission denied. You can only delete your own products.'}, 
                    status=status.HTTP_403_FORBIDDEN
                )
            
            force = str(request.query_params.get('force', '')).strip().lower() == 'true'
            # Only allow permanent deletion of trashed products unless force=true is explicitly requested
            if not force and (product.status or '').lower() != 'deleted':
                return Response(
                    {'error': 'Can only permanently delete products that are in trash. Move to trash first.'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            product_id = product.id
            product_title = product.title
            from uploads.models import MediaFile
            MediaFile.objects.filter(content_type_str='product', content_id=product_id).delete()
            product.delete()  # Hard delete from database (cascades GenericRelation images & triggers cleanup)
            
            logger.info(f"User {request.user.id} permanently deleted product {product_id} ({product_title})")
            
            return Response(
                {'message': 'Product permanently deleted successfully'}, 
                status=status.HTTP_204_NO_CONTENT
            )
            
        except Exception as e:
            logger.error(f"Error permanently deleting product: {e}")
            return Response(
                {'error': 'Failed to permanently delete product', 'details': str(e)}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['patch'])
    def restore(self, request, slug=None):
        """
        Restore product from trash - AUTHENTICATED ONLY + OWNERSHIP CHECK
        """
        try:
            product = self.get_object()
            
            # Check ownership
            if not self._check_ownership(product, request.user):
                logger.warning(f"User {request.user.id} attempted to restore product {product.id} without permission")
                return Response(
                    {'error': 'Permission denied. You can only restore your own products.'}, 
                    status=status.HTTP_403_FORBIDDEN
                )
            
            # Only allow restoration of deleted products
            if product.status != 'Deleted':
                return Response(
                    {'error': 'Can only restore products that are in trash'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Get target status from request, default to Draft
            target_status = request.data.get('status', 'Draft')
            valid_restore_statuses = ['Draft', 'Published', 'Active']
            
            if target_status not in valid_restore_statuses:
                return Response(
                    {'error': f'Invalid restore status. Valid options: {valid_restore_statuses}'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            product.status = target_status
            product.save()
            
            logger.info(f"User {request.user.id} restored product {product.id} to {target_status}")
            
            return Response({
                'message': f'Product restored to {target_status.lower()} successfully',
                'previous_status': 'Deleted',
                'current_status': target_status
            }, status=status.HTTP_200_OK)
            
        except Exception as e:
            logger.error(f"Error restoring product: {e}")
            return Response(
                {'error': 'Failed to restore product', 'details': str(e)}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=False, methods=['get'])
    def drafts(self, request):
        """
        Get draft products - AUTHENTICATED ONLY
        Regular users see their own drafts, admin/staff see all drafts
        """
        try:
            user = request.user
            
            # Admin/staff can see all drafts, regular users see only their own
            if user.is_staff or user.is_superuser:
                queryset = Product.objects.select_related(
                    'user', 'location', 'brand', 'model'
                ).prefetch_related(
                    'categories', 'images'
                ).filter(status='draft').order_by('-created_at')
            else:
                user_field = self._get_user_field()
                queryset = Product.objects.select_related(
                    'user', 'location', 'brand', 'model'
                ).prefetch_related(
                    'categories', 'images'
                ).filter(
                    **{user_field: user}, 
                    status='draft'
                ).order_by('-created_at')
            
            page = self.paginate_queryset(queryset)
            if page is not None:
                serializer = self.get_serializer(page, many=True)
                return self.get_paginated_response(serializer.data)
            
            serializer = self.get_serializer(queryset, many=True)
            return Response(serializer.data)
            
        except Exception as e:
            logger.error(f"Error fetching draft products: {e}")
            return Response(
                {'error': 'Failed to fetch draft products'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


    @action(detail=False, methods=['get'])
    def by_status(self, request):
        """
        Get products by status - AUTHENTICATED ONLY
        Regular users see their own products, admin/staff see all products
        Usage: /api/products/p/by_status/?status=published&query=search_term
        """
        status_param = 'unknown'
        queryset = None
        try:
            status_param = request.GET.get('status', '').lower()
            search_query = request.GET.get('query', '').strip()
            
            # Define status mappings
            status_mappings = {
                'published': ['published', 'active'],
                'deleted': ['deleted'],
                'draft': ['draft'],
                'archived': ['archived']
            }
            
            if status_param not in status_mappings:
                return Response({
                    'error': f'Invalid status parameter. Valid options: {list(status_mappings.keys())}'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            user = request.user
            status_values = status_mappings[status_param]
            
            # Admin/staff can see all products, regular users see only their own
            if user.is_staff or user.is_superuser:
                # Staff and admin users can see all products with the specified status
                if len(status_values) == 1:
                    queryset = Product.objects.select_related(
                        'user', 'location', 'brand', 'model'
                    ).prefetch_related(
                        'categories', 'images'
                    ).filter(status=status_values[0]).order_by('-created_at')
                else:
                    queryset = Product.objects.select_related(
                        'user', 'location', 'brand', 'model'
                    ).prefetch_related(
                        'categories', 'images'
                    ).filter(status__in=status_values).order_by('-created_at')
            else:
                # Regular users see only their own products with the specified status
                user_field = self._get_user_field()
                if len(status_values) == 1:
                    queryset = Product.objects.select_related(
                        'user', 'location', 'brand', 'model'
                    ).prefetch_related(
                        'categories', 'images'
                    ).filter(
                        **{user_field: user},
                        status=status_values[0]
                    ).order_by('-created_at')
                else:
                    queryset = Product.objects.select_related(
                        'user', 'location', 'brand', 'model'
                    ).prefetch_related(
                        'categories', 'images'
                    ).filter(
                        **{user_field: user},
                        status__in=status_values
                    ).order_by('-created_at')
            
            # Apply search filtering if query is provided
            if search_query:
                queryset = queryset.filter(
                    Q(title__icontains=search_query) | 
                    Q(description__icontains=search_query) |
                    Q(short_description__icontains=search_query)
                )
            
            page = self.paginate_queryset(queryset)
            if page is not None:
                serializer = self.get_serializer(page, many=True)
                return self.get_paginated_response(serializer.data)
            
            serializer = self.get_serializer(queryset, many=True)
            return Response(serializer.data)
            
        except NotFound:
            return Response({
                'count': queryset.count() if queryset is not None else 0,
                'next': None,
                'previous': None,
                'results': []
            })
        except Exception as e:
            logger.error(f"Error fetching products by status '{status_param}': {e}")
            return Response(
                {'error': f'Failed to fetch {status_param} products'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=False, methods=['get'])
    def trash(self, request):
        """
        Get trashed products - AUTHENTICATED ONLY
        Regular users see their own trashed products, admin/staff see all trashed products
        """
        try:
            user = request.user
            
            # Admin/staff can see all trashed products, regular users see only their own
            if user.is_staff or user.is_superuser:
                queryset = Product.objects.filter(status='deleted').order_by('-created_at')
            else:
                user_field = self._get_user_field()
                queryset = Product.objects.filter(
                    **{user_field: user}, 
                    status='deleted'
                ).order_by('-created_at')
            
            page = self.paginate_queryset(queryset)
            if page is not None:
                serializer = self.get_serializer(page, many=True)
                return self.get_paginated_response(serializer.data)
            
            serializer = self.get_serializer(queryset, many=True)
            return Response(serializer.data)
            
        except Exception as e:
            logger.error(f"Error fetching trashed products: {e}")
            return Response(
                {'error': 'Failed to fetch trashed products'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=False, methods=['delete'])
    def empty_trash(self, request):
        """
        Permanently delete all trashed products - AUTHENTICATED ONLY
        """
        try:
            user_field = self._get_user_field()
            trashed_products = Product.objects.filter(
                **{user_field: request.user}, 
                status='Deleted'
            )
            
            count = trashed_products.count()
            if count == 0:
                return Response(
                    {'message': 'Trash is already empty'}, 
                    status=status.HTTP_200_OK
                )
            
            # Confirm deletion with query parameter
            confirm = request.GET.get('confirm', '').lower()
            if confirm != 'true':
                return Response({
                    'message': f'Found {count} products in trash. Add ?confirm=true to permanently delete all.',
                    'count': count,
                    'warning': 'This action cannot be undone!'
                }, status=status.HTTP_200_OK)
            
            trashed_products.delete()
            
            logger.info(f"User {request.user.id} emptied trash - deleted {count} products permanently")
            
            return Response({
                'message': f'Successfully deleted {count} products permanently',
                'count': count
            }, status=status.HTTP_200_OK)
            
        except Exception as e:
            logger.error(f"Error emptying trash: {e}")
            return Response(
                {'error': 'Failed to empty trash', 'details': str(e)}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=False, methods=['get'])
    def stats(self, request):
        """
        Get user's product statistics - AUTHENTICATED ONLY
        """
        try:
            user_field = self._get_user_field()
            user_products = Product.objects.filter(**{user_field: request.user})
            
            stats = {
                'total': user_products.count(),
                'published': user_products.filter(status='Published').count(),
                'active': user_products.filter(status='Active').count(),
                'drafts': user_products.filter(status='Draft').count(),
                'archived': user_products.filter(status='Archived').count(),
                'trashed': user_products.filter(status='Deleted').count(),
            }
            
            return Response(stats)
            
        except Exception as e:
            logger.error(f"Error fetching product stats: {e}")
            return Response(
                {'error': 'Failed to fetch product statistics'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )



class ProductDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    Single product detail view - handles both public and authenticated access
    """
    queryset = Product.objects.all()
    serializer_class = ProductSerializer
    lookup_field = 'id'
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        """
        Filter based on authentication status
        """
        if self.request.user.is_authenticated:
            # Authenticated users can see their own products in any status + published products
            user_field = 'author' if hasattr(Product, 'author') else 'user'
            return Product.objects.filter(
                Q(**{user_field: self.request.user}) | Q(status__in=['published', 'draft'])
            )
        else:
            # Anonymous users only see published products
            return Product.objects.filter(status__in=['published'])

    def get_object(self):
        """
        Override to add ownership check for update/delete operations
        """
        obj = super().get_object()
        
        # For update/delete operations, check ownership or staff/admin privileges
        if self.request.method in ['PUT', 'PATCH', 'DELETE']:
            if not self.request.user.is_authenticated:
                raise PermissionDenied("Authentication required")

            is_staff = getattr(self.request.user, 'is_staff', False)
            is_superuser = getattr(self.request.user, 'is_superuser', False)
            if not (is_staff or is_superuser):
                owner = getattr(obj, 'user', None) or getattr(obj, 'author', None)
                if owner is None or owner != self.request.user:
                    raise PermissionDenied("You can only modify your own products")

        return obj


class RelatedProducts(APIView):
    """
    Intelligent related products endpoint that finds related products based on:
    1. Same subcategory, brand, and model (highest priority)
    2. Same category, brand, and model
    3. Same model (any brand/category)
    4. Same brand (any model/category)
    5. Same categories (any brand/model)
    6. Featured products (fallback)
    7. Any published products (last resort)
    
    Returns up to 4 related products ordered by relevance.
    """
    permission_classes = [AllowAny]
    
    def get(self, request, slug):
        try:
            # Find the base product
            base_product = get_object_or_404(Product, slug=slug, status__in=['published'])
            
            # Initialize the result list and tracking
            related_products = []
            max_results = 4
            
            # Get base product attributes
            base_categories = list(base_product.categories.all())
            base_brand = base_product.brand
            base_model = base_product.model
            
            logger.info(f"Finding related products for: {base_product.title}")
            logger.info(f"Base product - Brand: {base_brand}, Model: {base_model}, Categories: {[c.name for c in base_categories]}")
            
            # Helper function to add unique products
            def add_products_to_result(queryset, source_description):
                added_count = 0
                for product in queryset:
                    if len(related_products) >= max_results:
                        break
                    if product.pk not in [p.pk for p in related_products]:
                        related_products.append(product)
                        added_count += 1
                        logger.info(f"Added from {source_description}: {product.title}")
                return added_count
            
            # Priority 1: Same subcategory, same brand, same model
            if base_brand and base_model and base_categories:
                for category in base_categories:
                    if len(related_products) >= max_results:
                        break
                    
                    # Find products in same subcategory with same brand and model
                    subcategory_products = Product.objects.filter(
                        categories=category,
                        brand=base_brand,
                        model=base_model,
                        status__in=['published']
                    ).exclude(pk=base_product.pk).order_by('-created_at')
                    
                    added = add_products_to_result(
                        subcategory_products[:max_results - len(related_products)],
                        f"subcategory '{category.name}' + same brand + same model"
                    )
                    
                    if added > 0:
                        logger.info(f"Priority 1: Added {added} products from subcategory '{category.name}'")
            
            # Priority 2: Same category (parent), same brand, same model
            if len(related_products) < max_results and base_brand and base_model and base_categories:
                for category in base_categories:
                    if len(related_products) >= max_results:
                        break
                    
                    # Get parent category if exists
                    parent_category = category.parent if category.parent else category
                    
                    # Find products in same parent category with same brand and model
                    parent_category_products = Product.objects.filter(
                        categories__parent=parent_category,
                        brand=base_brand,
                        model=base_model,
                        status__in=['published']
                    ).exclude(pk=base_product.pk).order_by('-created_at')
                    
                    added = add_products_to_result(
                        parent_category_products[:max_results - len(related_products)],
                        f"parent category '{parent_category.name}' + same brand + same model"
                    )
                    
                    if added > 0:
                        logger.info(f"Priority 2: Added {added} products from parent category '{parent_category.name}'")
            
            # Priority 3: Same model (any brand/category)
            if len(related_products) < max_results and base_model:
                model_products = Product.objects.filter(
                    model=base_model,
                    status__in=['published']
                ).exclude(pk=base_product.pk).order_by('-created_at')
                
                added = add_products_to_result(
                    model_products[:max_results - len(related_products)],
                    f"same model '{base_model.name}'"
                )
                
                if added > 0:
                    logger.info(f"Priority 3: Added {added} products with same model")
            
            # Priority 4: Same brand (any model/category)
            if len(related_products) < max_results and base_brand:
                brand_products = Product.objects.filter(
                    brand=base_brand,
                    status__in=['published']
                ).exclude(pk=base_product.pk).order_by('-created_at')
                
                added = add_products_to_result(
                    brand_products[:max_results - len(related_products)],
                    f"same brand '{base_brand.name}'"
                )
                
                if added > 0:
                    logger.info(f"Priority 4: Added {added} products with same brand")
            
            # Priority 5: Same categories (any brand/model)
            if len(related_products) < max_results and base_categories:
                category_products = Product.objects.filter(
                    categories__in=base_categories,
                    status__in=['published']
                ).exclude(pk=base_product.pk).distinct().order_by('-created_at')
                
                added = add_products_to_result(
                    category_products[:max_results - len(related_products)],
                    "same categories"
                )
                
                if added > 0:
                    logger.info(f"Priority 5: Added {added} products with same categories")
            
            # Fallback: Featured products
            if len(related_products) < max_results:
                featured_products = Product.objects.filter(
                    status__in=['published'],
                    is_featured=True
                ).exclude(pk=base_product.pk).order_by('-created_at')
                
                added = add_products_to_result(
                    featured_products[:max_results - len(related_products)],
                    "featured products (fallback)"
                )
                
                if added > 0:
                    logger.info(f"Fallback: Added {added} featured products")
            
            # Last resort: Any published products
            if len(related_products) < max_results:
                any_products = Product.objects.filter(
                    status__in=['published']
                ).exclude(pk=base_product.pk).order_by('-created_at')
                
                added = add_products_to_result(
                    any_products[:max_results - len(related_products)],
                    "any published products (last resort)"
                )
                
                if added > 0:
                    logger.info(f"Last resort: Added {added} random products")
            
            logger.info(f"Final result: {len(related_products)} related products found")
            
            # Serialize and return results
            serializer = ProductSerializer(
                related_products, 
                many=True, 
                context={'request': request}
            )
            return Response(serializer.data, status=status.HTTP_200_OK)
            
        except Product.DoesNotExist:
            logger.error(f"Product with slug '{slug}' not found")
            return Response(
                {"error": "Product not found"}, 
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            logger.error(f"Error fetching related products for slug '{slug}': {e}")
            return Response(
                {"error": "Failed to fetch related products"}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )