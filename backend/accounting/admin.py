from django.contrib import admin

from .models import (
    Account,
    CourierShipment,
    InboundEmailLog,
    JournalEntry,
    JournalLine,
    VendorBill,
    WorkflowRun,
)


class JournalLineInline(admin.TabularInline):
    model = JournalLine
    extra = 0
    readonly_fields = ("account", "debit", "credit", "memo")
    can_delete = False


@admin.register(Account)
class AccountAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "account_type", "is_system", "is_active")
    list_filter = ("account_type", "is_active", "is_system")
    search_fields = ("code", "name")


@admin.register(JournalEntry)
class JournalEntryAdmin(admin.ModelAdmin):
    list_display = ("reference", "date", "description", "source_model", "source_id", "is_posted", "created_at")
    list_filter = ("source_model", "is_posted", "date")
    search_fields = ("reference", "description", "source_id")
    inlines = [JournalLineInline]
    readonly_fields = ("created_at",)


@admin.register(WorkflowRun)
class WorkflowRunAdmin(admin.ModelAdmin):
    list_display = ("workflow_name", "event_key", "department", "status", "retry_count", "updated_at")
    list_filter = ("department", "status", "workflow_name")
    search_fields = ("event_key", "workflow_name", "last_error")


@admin.register(VendorBill)
class VendorBillAdmin(admin.ModelAdmin):
    list_display = ("bill_number", "vendor_name", "bill_date", "due_date", "total_amount", "status")
    list_filter = ("status", "bill_date")
    search_fields = ("bill_number", "vendor_name", "vendor_email")


@admin.register(CourierShipment)
class CourierShipmentAdmin(admin.ModelAdmin):
    list_display = ("tracking_id", "order", "courier_partner", "status", "is_cod", "cod_amount", "cod_settled")
    list_filter = ("status", "is_cod", "cod_settled", "courier_partner")
    search_fields = ("tracking_id", "recipient_name", "recipient_phone")


@admin.register(InboundEmailLog)
class InboundEmailLogAdmin(admin.ModelAdmin):
    list_display = ("message_id", "sender", "subject", "status", "created_at")
    list_filter = ("status",)
    search_fields = ("message_id", "sender", "subject")
