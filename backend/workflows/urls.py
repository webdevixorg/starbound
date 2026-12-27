from django.urls import path, include
from rest_framework.routers import SimpleRouter
from .views import (
    SupplierViewSet,
    ServiceCenterRequestViewSet,
    StaffDispatchViewSet,
    ServiceTypeViewSet,
    AdminDashboardViewSet,
    AdminStaffViewSet,
    CustomerDashboardViewSet,
)

router = SimpleRouter()
router.register(r'supplier', SupplierViewSet, basename='supplier')
router.register(r'service-center/request', ServiceCenterRequestViewSet, basename='service-center-request')
router.register(r'staff/dispatch', StaffDispatchViewSet, basename='staff-dispatch')
router.register(r'service-types', ServiceTypeViewSet, basename='service-types')
router.register(r'admin-dashboard/staff', AdminStaffViewSet, basename='admin-staff')
router.register(r'admin-dashboard', AdminDashboardViewSet, basename='admin-dashboard')
router.register(r'customer-dashboard', CustomerDashboardViewSet, basename='customer-dashboard')

urlpatterns = [
    path(
        'admin-dashboard/agents/<int:pk>/',
        AdminStaffViewSet.as_view({'get': 'retrieve', 'put': 'update', 'patch': 'partial_update', 'delete': 'destroy'}),
        name='admin-dashboard-agent-detail-compat',
    ),
    path('', include(router.urls)),
]
