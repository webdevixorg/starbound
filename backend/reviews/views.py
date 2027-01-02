from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.generics import ListCreateAPIView
from rest_framework.pagination import PageNumberPagination
from django.shortcuts import get_object_or_404
from .models import Review
from .serializers import ReviewSerializer

class ReviewPagination(PageNumberPagination):
    page_size = 5
    page_size_query_param = 'page_size'
    max_page_size = 50

# ✅ Public product page: View approved reviews by product
class ReviewByProduct(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        product_id = request.query_params.get('product_id')
        if not product_id:
            return Response({'detail': 'product_id is required.'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            product_id = int(product_id)
        except ValueError:
            return Response({'detail': 'Invalid product_id format. Must be an integer.'}, status=status.HTTP_400_BAD_REQUEST)

        # Only fetch approved reviews for the given product (status=1)
        reviews = Review.objects.filter(product_id=product_id, status=1).select_related(
            'user', 'user__profile', 'user__profile__image'
        ).order_by('-created_at')
        
        paginator = ReviewPagination()
        result_page = paginator.paginate_queryset(reviews, request)
        serializer = ReviewSerializer(result_page, many=True)
        return paginator.get_paginated_response(serializer.data)

class ReviewByUser(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        user_id = request.data.get('user_id')
        if not user_id:
            return Response({"error": "user_id is required"}, status=status.HTTP_400_BAD_REQUEST)
            
        try:
            user_id = int(user_id)
        except ValueError:
            return Response({"error": "Invalid user_id format. Must be an integer."}, status=status.HTTP_400_BAD_REQUEST)

        reviews = Review.objects.filter(user_id=user_id).select_related(
            'product', 'user', 'user__profile', 'user__profile__image'
        )
        serializer = ReviewSerializer(reviews, many=True)
        return Response(serializer.data)


# ✅ Authenticated endpoint: Staff sees all, customers see their own reviews
class ReviewList(ListCreateAPIView):
    serializer_class = ReviewSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = ReviewPagination

    def get_queryset(self):
        user = self.request.user
        queryset = Review.objects.select_related('user', 'user__profile', 'user__profile__image')
        if getattr(user, 'is_staff', False):
            return queryset.exclude(status=0).order_by('-created_at')
        return queryset.filter(user=user).exclude(status=0).order_by('-created_at')

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


# ✅ Detail view: Edit only if owner or staff
class ReviewDetail(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        review = get_object_or_404(Review, pk=pk)
        user = request.user

        if not (getattr(user, 'is_staff', False) or review.user == user):
            return Response({'detail': 'Not authorized.'}, status=status.HTTP_403_FORBIDDEN)

        serializer = ReviewSerializer(review, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ✅ Public Testimonial View: returns approved general reviews (no product linked)
class TestimonialList(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        # Retrieve approved reviews (status=1) where product_id is null
        testimonials = Review.objects.filter(status=1, product__isnull=True).select_related(
            'user', 'user__profile', 'user__profile__image'
        ).order_by('-created_at')[:5]
        serializer = ReviewSerializer(testimonials, many=True)
        return Response(serializer.data)


# ✅ Public Product Reviews View: returns all approved product reviews for /product-reviews
class PublicProductReviewList(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        reviews = (
            Review.objects.filter(status=1, product__isnull=False)
            .select_related('product', 'user', 'user__profile', 'user__profile__image')
            .prefetch_related('product__categories', 'product__images')
            .order_by('-created_at')
        )
        paginator = ReviewPagination()
        paginator.page_size = 24
        result_page = paginator.paginate_queryset(reviews, request)
        serializer = ReviewSerializer(result_page, many=True, context={'request': request})
        return paginator.get_paginated_response(serializer.data)

