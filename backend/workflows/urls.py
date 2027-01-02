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
    ObdDtcViewSet,
    PublicServiceTrackView,
)
from .diagnostic_escalation_views import (
    DiagnosticEscalationListCreateView,
    DiagnosticEscalationDetailView,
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
        'obd-dtcs/',
        ObdDtcViewSet.as_view({'get': 'list'}),
        name='obd-dtc-list',
    ),
    path(
        'obd-dtcs/stats/',
        ObdDtcViewSet.as_view({'get': 'stats'}),
        name='obd-dtc-stats',
    ),
    path(
        'obd-dtcs/batch/',
        ObdDtcViewSet.as_view({'post': 'batch_lookup'}),
        name='obd-dtc-batch',
    ),
    path(
        'obd-dtcs/<str:code>/',
        ObdDtcViewSet.as_view({'get': 'retrieve_code'}),
        name='obd-dtc-detail',
    ),
    path(
        'admin-dashboard/agents/<int:pk>/',
        AdminStaffViewSet.as_view({'get': 'retrieve', 'put': 'update', 'patch': 'partial_update', 'delete': 'destroy'}),
        name='admin-dashboard-agent-detail-compat',
    ),
    path(
        'customer-dashboard/vehicles/<int:vehicle_id>/select/',
        CustomerDashboardViewSet.as_view({
            'post': 'select_vehicle',
        }),
        name='customer-dashboard-vehicle-select',
    ),
    path(
        'customer-dashboard/vehicles/<int:vehicle_id>/',
        CustomerDashboardViewSet.as_view({
            'get': 'vehicle_detail',
            'put': 'vehicle_detail',
            'patch': 'vehicle_detail',
            'delete': 'vehicle_detail',
        }),
        name='customer-dashboard-vehicle-detail',
    ),
    path(
        'customer-dashboard/vehicles/<int:vehicle_id>/replacements/',
        CustomerDashboardViewSet.as_view({
            'get': 'vehicle_replacements',
            'post': 'vehicle_replacements',
        }),
        name='customer-dashboard-vehicle-replacements',
    ),
    path(
        'customer-dashboard/vehicles/<int:vehicle_id>/replacements/<int:replacement_id>/',
        CustomerDashboardViewSet.as_view({
            'delete': 'vehicle_replacement_detail',
        }),
        name='customer-dashboard-vehicle-replacement-detail',
    ),
    path(
        'customer-dashboard/vehicles/<int:vehicle_id>/obd-logs/',
        CustomerDashboardViewSet.as_view({
            'get': 'vehicle_obd_logs',
            'post': 'vehicle_obd_logs',
        }),
        name='customer-dashboard-vehicle-obd-logs',
    ),
    path(
        'customer-dashboard/vehicles/<int:vehicle_id>/obd-logs/<int:log_id>/',
        CustomerDashboardViewSet.as_view({
            'delete': 'vehicle_obd_log_detail',
        }),
        name='customer-dashboard-vehicle-obd-log-detail',
    ),
    path(
        'customer-dashboard/vehicles/<int:vehicle_id>/ai-diagnose/',
        CustomerDashboardViewSet.as_view({
            'post': 'vehicle_ai_diagnose',
        }),
        name='customer-dashboard-vehicle-ai-diagnose',
    ),
    path(
        'customer-dashboard/vehicles/<int:vehicle_id>/service-kit/',
        CustomerDashboardViewSet.as_view({
            'get': 'vehicle_service_kit',
        }),
        name='customer-dashboard-vehicle-service-kit',
    ),
    path(
        'customer-dashboard/push-token/',
        CustomerDashboardViewSet.as_view({
            'post': 'register_push_token',
            'delete': 'register_push_token',
        }),
        name='customer-dashboard-push-token',
    ),
    path(
        'customer-dashboard/maintenance-reminders/',
        CustomerDashboardViewSet.as_view({
            'get': 'maintenance_reminders',
        }),
        name='customer-dashboard-maintenance-reminders',
    ),
    path(
        'customer-dashboard/service-history/',
        CustomerDashboardViewSet.as_view({
            'get': 'service_history',
        }),
        name='customer-dashboard-service-history',
    ),
    path(
        'service-track/<str:token>/',
        PublicServiceTrackView.as_view(),
        name='public-service-track',
    ),
    path(
        'diagnostic-escalations/',
        DiagnosticEscalationListCreateView.as_view(),
        name='diagnostic-escalation-list',
    ),
    path(
        'diagnostic-escalations/<str:escalation_id>/',
        DiagnosticEscalationDetailView.as_view(),
        name='diagnostic-escalation-detail',
    ),
    path('', include(router.urls)),
]
