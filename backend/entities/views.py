from rest_framework import permissions, viewsets
from django.db.models import Q
from django.utils.decorators import method_decorator
from django.views.decorators.cache import cache_page
from .models import Entity
from .serializers import EntitySerializer
import logging

logger = logging.getLogger(__name__)


class IsAdminOrReadOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return bool(request.user and request.user.is_authenticated and (request.user.is_staff or request.user.is_superuser))


class EntityViewSet(viewsets.ModelViewSet):
    queryset = Entity.objects.all().prefetch_related('children', 'children__children').order_by('name')
    serializer_class = EntitySerializer
    permission_classes = [IsAdminOrReadOnly]

    @method_decorator(cache_page(60 * 5))
    def list(self, request, *args, **kwargs):
        response = super().list(request, *args, **kwargs)
        response['Cache-Control'] = 'public, max-age=60, stale-while-revalidate=300'
        return response

    @property
    def paginator(self):
        """Disable pagination if no_page is provided"""
        if hasattr(self, 'request') and self.request and self.request.query_params.get('no_page') == 'true':
            return None
        return super().paginator

    def get_queryset(self):
        """
        Optional filtering by type, parent, and search.
        Examples:
        /api/entities/?type=brand
        /api/entities/?parent=3
        /api/entities/?search=toyota
        
        /api/entities/?parent__slug=toyota&type=model
        """
        queryset = super().get_queryset()
        
        # Filter by entity type
        entity_type = self.request.query_params.get('type')
        if entity_type:
            queryset = queryset.filter(type=entity_type)

        # Filter by has_image
        has_image = self.request.query_params.get('has_image')
        if has_image == 'true':
            queryset = queryset.exclude(image_url__isnull=True).exclude(image_url__exact='')
            
        # Filter by popular
        is_popular = self.request.query_params.get('is_popular')
        if is_popular == 'true':
            queryset = queryset.filter(is_popular=True)
        
        # Filter by slug
        slug = self.request.query_params.get('slug')
        if slug:
            queryset = queryset.filter(slug=slug)

        # Filter by parent ID
        parent_id = self.request.query_params.get('parent')
        if parent_id:
            queryset = queryset.filter(parent_id=parent_id)
        
        # Filter by parent slug (more user-friendly)
        parent_slug = self.request.query_params.get('parent__slug')
        if parent_slug:
            try:
                queryset = queryset.filter(parent__slug=parent_slug)
            except Exception as e:
                logger.error(f"Error filtering by parent__slug: {e}")
                try:
                    parent_entity = Entity.objects.get(slug=parent_slug, type='brand')
                    queryset = queryset.filter(parent_id=parent_entity.id)
                except Entity.DoesNotExist:
                    queryset = queryset.none()
        
        # Search functionality
        search_query = self.request.query_params.get('search')
        if search_query:
            queryset = queryset.filter(
                Q(name__icontains=search_query) |
                Q(description__icontains=search_query) |
                Q(slug__icontains=search_query)
            )
        
        return queryset

    def get_serializer_context(self):
        """
        Add request context to serializer for better URL handling
        """
        context = super().get_serializer_context()
        context['request'] = self.request
        return context