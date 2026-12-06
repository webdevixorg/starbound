from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import SupplierViewSet, ServiceCenterRequestViewSet, StaffDispatchViewSet, ServiceTypeViewSet, AdminDashboardViewSet, CustomerDashboardViewSet

router = DefaultRouter()
router.register(r'supplier', SupplierViewSet, basename='supplier')
router.register(r'service-center/request', ServiceCenterRequestViewSet, basename='service-center-request')
router.register(r'staff/dispatch', StaffDispatchViewSet, basename='staff-dispatch')
router.register(r'service-types', ServiceTypeViewSet, basename='service-types')
router.register(r'admin-dashboard', AdminDashboardViewSet, basename='admin-dashboard')
router.register(r'customer-dashboard', CustomerDashboardViewSet, basename='customer-dashboard')

urlpatterns = [
    path('', include(router.urls)),
]
