from django.urls import path
from .views import (
    ReviewByUser,
    ReviewList,
    ReviewDetail,
    ReviewByProduct,
    TestimonialList,
    PublicProductReviewList,
)

urlpatterns = [
    path('reviews/', ReviewList.as_view(), name='review-list'),  # for create (POST) and optionally list
    path('reviews/manage/', ReviewList.as_view(), name='review-manage'),  # staff/customers (list/manage)
    path('reviews/public/', PublicProductReviewList.as_view(), name='review-public'),
    path('reviews/by-product/', ReviewByProduct.as_view(), name='review-by-product'),
    path('reviews/testimonials/', TestimonialList.as_view(), name='testimonial-list'),
    path('reviews/by-user/', ReviewByUser.as_view(), name='review-by-user'),
    path('reviews/<int:pk>/', ReviewDetail.as_view(), name='review-detail'),
]
