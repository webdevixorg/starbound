import axiosInstance from './AxiosInstance';

export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE';

export interface AccountRecord {
  id: string;
  code: string;
  name: string;
  account_type: AccountType;
  description: string;
  is_system: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface JournalLineRecord {
  id: string;
  account: string;
  account_code: string;
  account_name: string;
  account_type: AccountType;
  debit: string;
  credit: string;
  memo: string;
}

export interface JournalEntryRecord {
  id: string;
  reference: string;
  date: string;
  description: string;
  source_model: string;
  source_id: string;
  is_posted: boolean;
  reversed_by: string | null;
  reversed_by_reference: string;
  created_by: number | null;
  created_by_username: string;
  total_debit: string;
  total_credit: string;
  lines: JournalLineRecord[];
  created_at: string;
}

export interface JournalLineDraft {
  account_code: string;
  debit: string;
  credit: string;
  memo?: string;
}

export interface TrialBalanceRow {
  account_id: string;
  code: string;
  name: string;
  account_type: AccountType;
  debit: string;
  credit: string;
  net_balance: string;
}

export interface FinancialReportsResponse {
  date_from: string | null;
  date_to: string | null;
  summary: {
    accounts_count: number;
    journal_entries_count: number;
    waiting_approvals_count: number;
    failed_workflows_count: number;
    unsettled_cod_count: number;
    unsettled_cod_total_lkr: string;
    pending_vendor_bills_count: number;
  };
  trial_balance: {
    rows: TrialBalanceRow[];
    total_debit: string;
    total_credit: string;
    is_balanced: boolean;
  };
  profit_and_loss: {
    revenue_accounts: TrialBalanceRow[];
    expense_accounts: TrialBalanceRow[];
    total_revenue: string;
    total_expenses: string;
    net_profit: string;
  };
  balance_sheet: {
    assets: TrialBalanceRow[];
    liabilities: TrialBalanceRow[];
    equity: TrialBalanceRow[];
    current_period_earnings: string;
    total_assets: string;
    total_liabilities: string;
    total_equity: string;
    total_liabilities_and_equity: string;
    equation_balanced: boolean;
  };
}

export type WorkflowDepartment = 'FINANCE' | 'COURIER' | 'EMAIL' | 'OPERATIONS' | 'MARKETING';
export type WorkflowStatus = 'RUNNING' | 'WAITING_APPROVAL' | 'COMPLETED' | 'FAILED' | 'REJECTED';

export interface WorkflowRunRecord {
  id: string;
  event_key: string;
  workflow_name: string;
  department: WorkflowDepartment;
  status: WorkflowStatus;
  completed_steps: string[];
  context: Record<string, unknown>;
  last_error: string;
  retry_count: number;
  approved_by: number | null;
  approved_by_username: string;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export type VendorBillStatus = 'DRAFT' | 'WAITING_APPROVAL' | 'APPROVED' | 'PAID' | 'REJECTED';

export interface VendorBillRecord {
  id: string;
  bill_number: string;
  vendor_name: string;
  vendor_email: string;
  bill_date: string;
  due_date: string | null;
  total_amount: string;
  currency: string;
  expense_account: string | null;
  expense_account_code: string;
  expense_account_name: string;
  status: VendorBillStatus;
  source_email_message_id: string;
  attachment_metadata: Array<Record<string, unknown>>;
  notes: string;
  ap_journal_entry: string | null;
  ap_journal_reference: string;
  payment_journal_entry: string | null;
  payment_journal_reference: string;
  approved_by: number | null;
  approved_by_username: string;
  approved_at: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export type CourierShipmentStatus =
  | 'BOOKED'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'RETURNED'
  | 'CANCELLED';

export interface CourierShipmentRecord {
  id: string;
  order: number;
  order_fulfillment: string;
  courier_partner: string;
  tracking_id: string;
  waybill_url: string;
  recipient_name: string;
  recipient_phone: string;
  shipping_address: string;
  weight_kg: string;
  is_cod: boolean;
  cod_amount: string;
  courier_fee_lkr: string;
  status: CourierShipmentStatus;
  cod_settled: boolean;
  cod_settled_at: string | null;
  settlement_journal_entry: string | null;
  settlement_journal_reference: string;
  webhook_history: Array<Record<string, unknown>>;
  dispatched_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface InboundEmailLogRecord {
  id: string;
  message_id: string;
  folder_id: string;
  sender: string;
  subject: string;
  fetched_content_preview: string;
  attachments: Array<Record<string, unknown>>;
  status: 'RECEIVED' | 'PROCESSING' | 'PROCESSED' | 'FAILED';
  error_message: string;
  vendor_bill: string | null;
  vendor_bill_number: string;
  workflow_run: string | null;
  workflow_status: string;
  created_at: string;
  updated_at: string;
}

export interface IntegrationCredentialsResponse {
  storage_backend: string;
  updated_at: string | null;
  updated_by: string;
  zoho: {
    region: 'com' | 'in' | 'eu' | 'com.au' | 'jp';
    configured: boolean;
    client_id_hint: string;
    client_secret_hint: string;
    refresh_token_hint: string;
    webhook_secret_hint: string;
    has_client_id: boolean;
    has_client_secret: boolean;
    has_refresh_token: boolean;
    has_account_id: boolean;
    has_webhook_secret: boolean;
    account_id: string;
    from_address: string;
    token_url: string;
    mail_base: string;
  };
  courier: {
    configured: boolean;
    partner_name: string;
    api_url: string;
    api_key_hint: string;
    webhook_secret_hint: string;
    has_api_key: boolean;
    has_webhook_secret: boolean;
  };
  automation: {
    admin_alert_email: string;
    refund_hitl_threshold_lkr: string;
    has_cron_secret: boolean;
    cron_secret_hint: string;
  };
}

export interface ZohoStatusResponse {
  zoho: {
    region?: string;
    configured: boolean;
    has_client_id: boolean;
    has_client_secret: boolean;
    has_refresh_token: boolean;
    has_account_id: boolean;
    has_webhook_secret: boolean;
    account_id?: string;
    from_address: string;
    mail_base: string;
    token_url: string;
  };
  credentials?: IntegrationCredentialsResponse;
  webhook_endpoint: string;
  courier_webhook_endpoint: string;
  daily_cron_endpoint?: string;
  inbound_logs: InboundEmailLogRecord[];
}

export function formatLkr(value: string | number | null | undefined): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return 'Rs. 0.00';
  return `Rs. ${num.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function extractApiError(err: unknown, fallback = 'Request failed. Please try again.'): string {
  const e = err as {
    response?: { data?: { detail?: string; error?: string; message?: string } | Record<string, unknown> };
    message?: string;
  };
  const data = e?.response?.data;
  if (data && typeof data === 'object') {
    if (typeof (data as { detail?: unknown }).detail === 'string') {
      return (data as { detail: string }).detail;
    }
    if (typeof (data as { error?: unknown }).error === 'string') {
      return (data as { error: string }).error;
    }
    const entries = Object.entries(data);
    if (entries.length > 0) {
      const [key, val] = entries[0];
      if (Array.isArray(val) && val.length > 0) {
        return `${key}: ${String(val[0])}`;
      }
      if (typeof val === 'string') {
        return `${key}: ${val}`;
      }
    }
  }
  return e?.message || fallback;
}

export function validateBalancedJournalLines(lines: JournalLineDraft[]): {
  totalDebit: number;
  totalCredit: number;
  difference: number;
  isBalanced: boolean;
  error: string | null;
} {
  let totalDebitCents = 0;
  let totalCreditCents = 0;
  let activeCount = 0;

  for (const line of lines) {
    const d = Number(line.debit || 0);
    const c = Number(line.credit || 0);
    if (!Number.isFinite(d) || !Number.isFinite(c) || d < 0 || c < 0) {
      return {
        totalDebit: 0,
        totalCredit: 0,
        difference: 0,
        isBalanced: false,
        error: 'Debit and credit values must be non-negative numbers.',
      };
    }
    if (d > 0 && c > 0) {
      return {
        totalDebit: totalDebitCents / 100,
        totalCredit: totalCreditCents / 100,
        difference: Math.abs(totalDebitCents - totalCreditCents) / 100,
        isBalanced: false,
        error: 'A single journal line cannot contain both a debit and a credit.',
      };
    }
    if (d > 0 || c > 0) {
      if (!line.account_code?.trim()) {
        return {
          totalDebit: totalDebitCents / 100,
          totalCredit: totalCreditCents / 100,
          difference: Math.abs(totalDebitCents - totalCreditCents) / 100,
          isBalanced: false,
          error: 'Every non-zero line must select an account.',
        };
      }
      activeCount += 1;
      totalDebitCents += Math.round(d * 100);
      totalCreditCents += Math.round(c * 100);
    }
  }

  const totalDebit = totalDebitCents / 100;
  const totalCredit = totalCreditCents / 100;
  const difference = Math.abs(totalDebitCents - totalCreditCents) / 100;

  if (activeCount < 2) {
    return {
      totalDebit,
      totalCredit,
      difference,
      isBalanced: false,
      error: 'Enter at least two non-zero journal lines.',
    };
  }
  if (totalDebitCents !== totalCreditCents) {
    return {
      totalDebit,
      totalCredit,
      difference,
      isBalanced: false,
      error: `Unbalanced entry: Debit (${formatLkr(totalDebit)}) != Credit (${formatLkr(totalCredit)}).`,
    };
  }
  return {
    totalDebit,
    totalCredit,
    difference: 0,
    isBalanced: true,
    error: null,
  };
}

export function buildTrialBalanceCsv(
  rows: TrialBalanceRow[],
  totalDebit: string,
  totalCredit: string,
): string {
  const escapeCsv = (val: string) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const header = ['Code', 'Account Name', 'Type', 'Debit (LKR)', 'Credit (LKR)', 'Net Balance (LKR)'];
  const lines = [header.join(',')];
  for (const row of rows) {
    lines.push(
      [
        escapeCsv(row.code),
        escapeCsv(row.name),
        escapeCsv(row.account_type),
        row.debit,
        row.credit,
        row.net_balance,
      ].join(','),
    );
  }
  lines.push(['""', '"TOTAL"', '""', totalDebit, totalCredit, '""'].join(','));
  return lines.join('\n');
}

export function buildZohoDelugeScript(
  backendApiBase: string,
  webhookSecretPlaceholder = 'your_shared_secret',
): string {
  const cleanBase = (backendApiBase || 'https://your-backend-domain.com')
    .replace(/\/+$/, '')
    .replace(/\/api$/, '');
  return `headerMap = Map();
headerMap.put("X-Webhook-Secret", "${webhookSecretPlaceholder}");
headerMap.put("Content-Type", "application/json");

bodyMap = Map();
bodyMap.put("message_id", mail_messageId);
bodyMap.put("folder_id", mail_folderId);
bodyMap.put("sender", mail_fromAddress);
bodyMap.put("subject", mail_subject);

resp = invokeUrl
[
    url: "${cleanBase}/api/webhooks/zoho-inbound/"
    type: POST
    parameters: bodyMap.toString()
    headers: headerMap
];`;
}

// --- API Calls ---

function unwrapList<T>(data: T[] | { results?: T[] }): T[] {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.results)) return data.results;
  return [];
}

export async function fetchFinancialReports(params?: {
  date_from?: string;
  date_to?: string;
}): Promise<FinancialReportsResponse> {
  const { data } = await axiosInstance.get<FinancialReportsResponse>('/admin/accounting/reports/', {
    params,
  });
  return data;
}

export async function fetchAccounts(): Promise<AccountRecord[]> {
  const { data } = await axiosInstance.get<AccountRecord[] | { results: AccountRecord[] }>(
    '/admin/accounting/accounts/',
  );
  return unwrapList(data);
}

export async function createAccount(payload: {
  code: string;
  name: string;
  account_type: AccountType;
  description?: string;
}): Promise<AccountRecord> {
  const { data } = await axiosInstance.post<AccountRecord>('/admin/accounting/accounts/', payload);
  return data;
}

export async function seedDefaultAccounts(): Promise<{
  created_count: number;
  created_codes: string[];
  total_accounts: number;
  accounts: AccountRecord[];
}> {
  const { data } = await axiosInstance.post('/admin/accounting/accounts/seed/');
  return data;
}

export async function fetchJournalEntries(params?: {
  source_model?: string;
  q?: string;
}): Promise<JournalEntryRecord[]> {
  const { data } = await axiosInstance.get<JournalEntryRecord[] | { results: JournalEntryRecord[] }>(
    '/admin/accounting/journals/',
    { params },
  );
  return unwrapList(data);
}

export async function createJournalEntry(payload: {
  reference: string;
  date: string;
  description: string;
  source_model?: string;
  lines: JournalLineDraft[];
}): Promise<{ created: boolean; entry: JournalEntryRecord }> {
  const { data } = await axiosInstance.post('/admin/accounting/journals/', payload);
  return data;
}

export async function reverseJournalEntry(
  entryId: string,
  reason?: string,
): Promise<JournalEntryRecord> {
  const { data } = await axiosInstance.post<JournalEntryRecord>(
    `/admin/accounting/journals/${entryId}/reverse/`,
    { reason: reason || '' },
  );
  return data;
}

export async function fetchWorkflowRuns(params?: {
  status?: string;
  department?: string;
}): Promise<WorkflowRunRecord[]> {
  const { data } = await axiosInstance.get<WorkflowRunRecord[] | { results: WorkflowRunRecord[] }>(
    '/admin/workflows/runs/',
    { params },
  );
  return unwrapList(data);
}

export async function triggerOrderFulfillment(orderId: number): Promise<WorkflowRunRecord> {
  const { data } = await axiosInstance.post<WorkflowRunRecord>(
    '/admin/workflows/trigger-order-fulfillment/',
    { order_id: orderId },
  );
  return data;
}

export async function runDailyOpsAudit(params?: {
  low_stock_threshold?: number;
  overdue_cod_days?: number;
}): Promise<WorkflowRunRecord> {
  const { data } = await axiosInstance.post<WorkflowRunRecord>(
    '/admin/workflows/run-daily-ops/',
    params || {},
  );
  return data;
}

export async function approveWorkflowRun(runId: string): Promise<WorkflowRunRecord> {
  const { data } = await axiosInstance.post<WorkflowRunRecord>(
    `/admin/workflows/runs/${runId}/approve/`,
  );
  return data;
}

export async function rejectWorkflowRun(runId: string, reason?: string): Promise<WorkflowRunRecord> {
  const { data } = await axiosInstance.post<WorkflowRunRecord>(
    `/admin/workflows/runs/${runId}/reject/`,
    { reason: reason || '' },
  );
  return data;
}

export async function retryWorkflowRun(runId: string): Promise<WorkflowRunRecord> {
  const { data } = await axiosInstance.post<WorkflowRunRecord>(
    `/admin/workflows/runs/${runId}/retry/`,
  );
  return data;
}

export async function fetchVendorBills(status?: string): Promise<VendorBillRecord[]> {
  const { data } = await axiosInstance.get<VendorBillRecord[] | { results: VendorBillRecord[] }>(
    '/admin/accounting/vendor-bills/',
    { params: status ? { status } : undefined },
  );
  return unwrapList(data);
}

export async function createVendorBill(payload: {
  bill_number: string;
  vendor_name: string;
  vendor_email?: string;
  bill_date: string;
  due_date?: string | null;
  total_amount: string;
  expense_account?: string | null;
  notes?: string;
}): Promise<VendorBillRecord> {
  const { data } = await axiosInstance.post<VendorBillRecord>(
    '/admin/accounting/vendor-bills/',
    payload,
  );
  return data;
}

export async function approveVendorBill(billId: string): Promise<VendorBillRecord> {
  const { data } = await axiosInstance.post<VendorBillRecord>(
    `/admin/accounting/vendor-bills/${billId}/approve/`,
  );
  return data;
}

export async function markVendorBillPaid(billId: string): Promise<VendorBillRecord> {
  const { data } = await axiosInstance.post<VendorBillRecord>(
    `/admin/accounting/vendor-bills/${billId}/mark-paid/`,
  );
  return data;
}

export async function rejectVendorBill(billId: string): Promise<VendorBillRecord> {
  const { data } = await axiosInstance.post<VendorBillRecord>(
    `/admin/accounting/vendor-bills/${billId}/reject/`,
  );
  return data;
}

export async function fetchCourierShipments(params?: {
  cod_only?: 'true';
  unsettled?: 'true';
}): Promise<CourierShipmentRecord[]> {
  const { data } = await axiosInstance.get<
    CourierShipmentRecord[] | { results: CourierShipmentRecord[] }
  >('/admin/accounting/shipments/', { params });
  return unwrapList(data);
}

export async function settleShipmentCod(
  shipmentId: string,
  courierFeeLkr?: string,
): Promise<{ shipment: CourierShipmentRecord; journal_reference: string }> {
  const { data } = await axiosInstance.post(
    `/admin/accounting/shipments/${shipmentId}/settle-cod/`,
    courierFeeLkr !== undefined && courierFeeLkr !== '' ? { courier_fee_lkr: courierFeeLkr } : {},
  );
  return data;
}

export async function updateShipmentStatus(
  shipmentId: string,
  status: CourierShipmentStatus,
): Promise<{ shipment: CourierShipmentRecord }> {
  const { data } = await axiosInstance.post(
    `/admin/accounting/shipments/${shipmentId}/update-status/`,
    { status },
  );
  return data;
}

export async function fetchZohoStatus(): Promise<ZohoStatusResponse> {
  const { data } = await axiosInstance.get<ZohoStatusResponse>('/admin/integrations/zoho/status/');
  return data;
}

export async function sendZohoTestEmail(payload: {
  to_address: string;
  subject: string;
  html_content: string;
  reply_to_message_id?: string;
}): Promise<{ dry_run: boolean; messageId: string }> {
  const { data } = await axiosInstance.post('/admin/integrations/zoho/send-test/', payload);
  return data;
}

// --- Phase 2 & 3 HITL Automation Types & APIs ---

export interface BackgroundJobRecord {
  id: string;
  job_type: string;
  idempotency_key: string;
  payload: Record<string, unknown>;
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'DEAD';
  attempts: number;
  max_attempts: number;
  run_after: string;
  locked_at: string | null;
  worker_id: string;
  last_error: string;
  result: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface TaxInvoiceRecord {
  id: string;
  order: number;
  invoice_number: string;
  issue_date: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  billing_address: string;
  subtotal_lkr: string;
  tax_lkr: string;
  total_lkr: string;
  payment_status: 'PAID' | 'COD_PENDING' | 'REFUNDED';
  pdf_url: string;
  line_items: Array<Record<string, unknown>>;
  journal_entry: string | null;
  journal_reference: string;
  created_at: string;
}

export type PurchaseOrderStatus =
  | 'DRAFT'
  | 'WAITING_APPROVAL'
  | 'SENT'
  | 'RECEIVED'
  | 'CANCELLED';

export interface PurchaseOrderItem {
  product_id?: number;
  sku: string;
  title: string;
  current_stock?: number;
  qty: number;
  unit_cost_lkr: string;
  line_total_lkr: string;
}

export interface PurchaseOrderRecord {
  id: string;
  po_number: string;
  supplier_name: string;
  supplier_email: string;
  status: PurchaseOrderStatus;
  items: PurchaseOrderItem[];
  total_amount: string;
  notes: string;
  zoho_message_id: string;
  inventory_journal_reference: string;
  approved_by_username: string;
  approved_at: string | null;
  sent_at: string | null;
  received_at: string | null;
  created_at: string;
}

export type RefundRequestStatus = 'WAITING_APPROVAL' | 'APPROVED' | 'PROCESSED' | 'REJECTED';

export interface RefundRequestRecord {
  id: string;
  order: number;
  refund_number: string;
  amount_lkr: string;
  reason: string;
  is_auto_approved: boolean;
  status: RefundRequestStatus;
  reversal_journal_reference: string;
  workflow_run: string | null;
  requested_by_username: string;
  approved_by_username: string;
  approved_at: string | null;
  created_at: string;
}

export interface ReplenishmentScheduleRecord {
  id: string;
  order: number;
  customer_name: string;
  customer_email: string;
  product_summary: string[];
  send_after: string;
  status: 'SCHEDULED' | 'SENT' | 'SKIPPED' | 'FAILED';
  zoho_message_id: string;
  sent_at: string | null;
  created_at: string;
}

export interface CodCsvReconcileResponse {
  auto_settled_count: number;
  already_settled_count: number;
  discrepancies_count: number;
  auto_settled: Array<{
    row: number;
    tracking_id: string;
    order_id: number;
    cod_amount: string;
    courier_fee: string;
    journal_reference: string;
  }>;
  discrepancies: Array<{
    row: number;
    tracking_id: string;
    issue: string;
    expected_cod?: string;
    reported_cod?: string;
  }>;
  workflow_run_id: string | null;
}

export function buildSampleCodCsv(): string {
  return 'tracking_id,cod_collected,courier_fee\nLGV-EXAMPLE1,12500.00,550.00';
}

export async function fetchBackgroundJobs(): Promise<BackgroundJobRecord[]> {
  const { data } = await axiosInstance.get<
    BackgroundJobRecord[] | { results: BackgroundJobRecord[] }
  >('/admin/workflows/jobs/');
  return unwrapList(data);
}

export async function drainBackgroundJobs(): Promise<{
  reclaimed_background_jobs: number;
  recovered_stale_videos: number;
  processed_count: number;
}> {
  const { data } = await axiosInstance.post('/admin/workflows/jobs/drain/');
  return data;
}

export async function requeueBackgroundJob(jobId: string): Promise<BackgroundJobRecord> {
  const { data } = await axiosInstance.post<BackgroundJobRecord>(
    `/admin/workflows/jobs/${jobId}/requeue/`,
  );
  return data;
}

export async function fetchTaxInvoices(): Promise<TaxInvoiceRecord[]> {
  const { data } = await axiosInstance.get<TaxInvoiceRecord[] | { results: TaxInvoiceRecord[] }>(
    '/admin/accounting/invoices/',
  );
  return unwrapList(data);
}

export async function generateTaxInvoice(orderId: number): Promise<TaxInvoiceRecord> {
  const { data } = await axiosInstance.post<TaxInvoiceRecord>(
    '/admin/accounting/invoices/generate/',
    { order_id: orderId },
  );
  return data;
}

export async function downloadTaxInvoicePdf(invoiceId: string, invoiceNumber: string): Promise<void> {
  const response = await axiosInstance.get(`/admin/accounting/invoices/${invoiceId}/download/`, {
    responseType: 'blob',
  });
  const blob = new Blob([response.data], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${invoiceNumber}.pdf`;
  link.click();
  URL.revokeObjectURL(url);
}

export async function fetchPurchaseOrders(): Promise<PurchaseOrderRecord[]> {
  const { data } = await axiosInstance.get<
    PurchaseOrderRecord[] | { results: PurchaseOrderRecord[] }
  >('/admin/accounting/purchase-orders/');
  return unwrapList(data);
}

export async function createPurchaseOrder(payload: {
  po_number: string;
  supplier_name: string;
  supplier_email?: string;
  items: PurchaseOrderItem[];
  total_amount: string;
  notes?: string;
}): Promise<PurchaseOrderRecord> {
  const { data } = await axiosInstance.post<PurchaseOrderRecord>(
    '/admin/accounting/purchase-orders/',
    payload,
  );
  return data;
}

export async function approveSendPurchaseOrder(poId: string): Promise<PurchaseOrderRecord> {
  const { data } = await axiosInstance.post<PurchaseOrderRecord>(
    `/admin/accounting/purchase-orders/${poId}/approve-send/`,
  );
  return data;
}

export async function receivePurchaseOrder(poId: string): Promise<PurchaseOrderRecord> {
  const { data } = await axiosInstance.post<PurchaseOrderRecord>(
    `/admin/accounting/purchase-orders/${poId}/receive/`,
  );
  return data;
}

export async function cancelPurchaseOrder(poId: string): Promise<PurchaseOrderRecord> {
  const { data } = await axiosInstance.post<PurchaseOrderRecord>(
    `/admin/accounting/purchase-orders/${poId}/cancel/`,
  );
  return data;
}

export async function fetchRefundRequests(): Promise<RefundRequestRecord[]> {
  const { data } = await axiosInstance.get<
    RefundRequestRecord[] | { results: RefundRequestRecord[] }
  >('/admin/accounting/refunds/');
  return unwrapList(data);
}

export async function requestOrderRefund(payload: {
  order_id: number;
  amount_lkr?: string;
  reason?: string;
}): Promise<RefundRequestRecord> {
  const { data } = await axiosInstance.post<RefundRequestRecord>(
    '/admin/accounting/refunds/request-refund/',
    payload,
  );
  return data;
}

export async function approveRefundRequest(refundId: string): Promise<RefundRequestRecord> {
  const { data } = await axiosInstance.post<RefundRequestRecord>(
    `/admin/accounting/refunds/${refundId}/approve/`,
  );
  return data;
}

export async function rejectRefundRequest(
  refundId: string,
  reason?: string,
): Promise<RefundRequestRecord> {
  const { data } = await axiosInstance.post<RefundRequestRecord>(
    `/admin/accounting/refunds/${refundId}/reject/`,
    { reason: reason || '' },
  );
  return data;
}

export async function fetchReplenishmentSchedules(): Promise<ReplenishmentScheduleRecord[]> {
  const { data } = await axiosInstance.get<
    ReplenishmentScheduleRecord[] | { results: ReplenishmentScheduleRecord[] }
  >('/admin/workflows/replenishments/');
  return unwrapList(data);
}

export async function runDueReplenishments(): Promise<{
  date: string;
  sent_count: number;
  skipped_count: number;
  failed_count: number;
}> {
  const { data } = await axiosInstance.post('/admin/workflows/replenishments/run-due/');
  return data;
}

export async function parseVendorBillDocument(payload: {
  file?: File | null;
  text?: string;
}): Promise<{ extraction: Record<string, unknown>; bill: VendorBillRecord }> {
  const formData = new FormData();
  if (payload.file) {
    formData.append('file', payload.file);
  }
  if (payload.text) {
    formData.append('text', payload.text);
  }
  const { data } = await axiosInstance.post('/admin/accounting/vendor-bills/parse-document/', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function reconcileCodCsvStatement(
  csvText: string,
): Promise<CodCsvReconcileResponse> {
  const { data } = await axiosInstance.post<CodCsvReconcileResponse>(
    '/admin/accounting/shipments/reconcile-csv/',
    { csv_text: csvText },
  );
  return data;
}

export async function fetchIntegrationCredentials(): Promise<IntegrationCredentialsResponse> {
  const { data } = await axiosInstance.get<IntegrationCredentialsResponse>(
    '/admin/integrations/credentials/',
  );
  return data;
}

export async function saveIntegrationCredentials(
  payload: Record<string, string | boolean | undefined>,
): Promise<{ saved: boolean; credentials: IntegrationCredentialsResponse }> {
  const { data } = await axiosInstance.put('/admin/integrations/credentials/', payload);
  return data;
}

export async function exchangeZohoGrantCode(payload: {
  zoho_region: string;
  zoho_client_id?: string;
  zoho_client_secret?: string;
  grant_code: string;
}): Promise<{
  exchanged: boolean;
  account_id: string;
  from_address: string;
  accounts_found: number;
  credentials: IntegrationCredentialsResponse;
}> {
  const { data } = await axiosInstance.post('/admin/integrations/zoho/exchange-code/', payload);
  return data;
}

export async function testZohoConnection(): Promise<{
  ok: boolean;
  region: string;
  mail_base: string;
  accounts: Array<{ account_id: string; email: string; display_name: string }>;
}> {
  const { data } = await axiosInstance.post('/admin/integrations/zoho/test-connection/');
  return data;
}


