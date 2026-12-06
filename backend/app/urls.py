# system/urls.py  (main project urls.py)
from django.urls import path, include

urlpatterns = [
    # Routes for the posts app
    path('posts/', include('app.posts.urls')),

    # Routes for the FAQ app
    path('faqs/', include('app.faq.urls')),

    # Routes for the product app
    path('products/', include('app.product.urls')),

    # Routes for the banners app
    path('banners/', include('app.banners.urls')),

    # Routes for site settings
    path('site-settings/', include('app.site_settings.urls')),
]
