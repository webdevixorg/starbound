from django.urls import include, path
from rest_framework.routers import SimpleRouter

from accounting.views import (
    AccountViewSet,
    BackgroundJobViewSet,
    CourierShipmentViewSet,
    CourierStatusWebhookAPIView,
    DailyOpsCronWebhookAPIView,
    FinancialReportsAPIView,
    IntegrationCredentialsAPIView,
    JournalEntryViewSet,
    PurchaseOrderViewSet,
    RefundRequestViewSet,
    ReplenishmentScheduleViewSet,
    RunDailyOpsAPIView,
    TaxInvoiceViewSet,
    TriggerOrderFulfillmentAPIView,
    VendorBillViewSet,
    WorkflowRunViewSet,
    ZohoExchangeCodeAPIView,
    ZohoInboundWebhookAPIView,
    ZohoIntegrationStatusAPIView,
    ZohoSendTestEmailAPIView,
    ZohoTestConnectionAPIView,
)

router = SimpleRouter()
router.register(r"admin/accounting/accounts", AccountViewSet, basename="accounting-accounts")
router.register(r"admin/accounting/journals", JournalEntryViewSet, basename="accounting-journals")
router.register(r"admin/accounting/vendor-bills", VendorBillViewSet, basename="accounting-vendor-bills")
router.register(r"admin/accounting/shipments", CourierShipmentViewSet, basename="accounting-shipments")
router.register(r"admin/accounting/invoices", TaxInvoiceViewSet, basename="accounting-invoices")
router.register(r"admin/accounting/purchase-orders", PurchaseOrderViewSet, basename="accounting-purchase-orders")
router.register(r"admin/accounting/refunds", RefundRequestViewSet, basename="accounting-refunds")
router.register(r"admin/workflows/runs", WorkflowRunViewSet, basename="workflow-runs")
router.register(r"admin/workflows/jobs", BackgroundJobViewSet, basename="workflow-jobs")
router.register(r"admin/workflows/replenishments", ReplenishmentScheduleViewSet, basename="workflow-replenishments")

urlpatterns = [
    path("", include(router.urls)),
    path("admin/accounting/reports/", FinancialReportsAPIView.as_view(), name="accounting-reports"),
    path(
        "admin/workflows/trigger-order-fulfillment/",
        TriggerOrderFulfillmentAPIView.as_view(),
        name="workflow-trigger-order-fulfillment",
    ),
    path(
        "admin/workflows/run-daily-ops/",
        RunDailyOpsAPIView.as_view(),
        name="workflow-run-daily-ops",
    ),
    path(
        "admin/integrations/credentials/",
        IntegrationCredentialsAPIView.as_view(),
        name="integration-credentials",
    ),
    path(
        "admin/integrations/zoho/status/",
        ZohoIntegrationStatusAPIView.as_view(),
        name="zoho-integration-status",
    ),
    path(
        "admin/integrations/zoho/exchange-code/",
        ZohoExchangeCodeAPIView.as_view(),
        name="zoho-exchange-code",
    ),
    path(
        "admin/integrations/zoho/test-connection/",
        ZohoTestConnectionAPIView.as_view(),
        name="zoho-test-connection",
    ),
    path(
        "admin/integrations/zoho/send-test/",
        ZohoSendTestEmailAPIView.as_view(),
        name="zoho-send-test",
    ),
    # External inbound webhooks & scheduled cron trigger
    path(
        "webhooks/zoho-inbound/",
        ZohoInboundWebhookAPIView.as_view(),
        name="webhook-zoho-inbound",
    ),
    path(
        "webhooks/courier-status/",
        CourierStatusWebhookAPIView.as_view(),
        name="webhook-courier-status",
    ),
    path(
        "webhooks/daily-ops-cron/",
        DailyOpsCronWebhookAPIView.as_view(),
        name="webhook-daily-ops-cron",
    ),
]
