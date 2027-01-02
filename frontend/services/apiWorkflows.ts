import axiosInstance from './AxiosInstance';
import { extractApiError, unwrapList } from './apiUtils';

export { extractApiError };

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
  payments?: {
    payhere: {
      configured: boolean;
      merchant_id: string;
      sandbox: boolean;
      has_merchant_secret: boolean;
      merchant_secret_hint: string;
    };
    koko: {
      configured: boolean;
      merchant_id: string;
      sandbox: boolean;
      has_api_key: boolean;
      api_key_hint: string;
      has_private_key: boolean;
      private_key_hint: string;
    };
    mintpay: {
      configured: boolean;
      merchant_id: string;
      sandbox: boolean;
      has_secret_key: boolean;
      secret_key_hint: string;
    };
  };
  messaging?: {
    whatsapp: {
      configured: boolean;
      phone_number_id: string;
      business_account_id: string;
      has_access_token: boolean;
      access_token_hint: string;
      has_verify_token: boolean;
      verify_token_hint: string;
    };
    sms: {
      configured: boolean;
      provider: 'dialog_esms';
      user_id: string;
      sender_id: string;
      has_api_key: boolean;
      api_key_hint: string;
    };
    templates?: Record<
      'placed' | 'shipped' | 'delivered',
      {
        email_subject: string;
        email_body: string;
        messaging_body: string;
      }
    >;
    default_templates?: Record<
      'placed' | 'shipped' | 'delivered',
      {
        email_subject: string;
        email_body: string;
        messaging_body: string;
      }
    >;
  };
  google_oauth?: {
    configured: boolean;
    client_id: string;
    has_client_secret: boolean;
    client_secret_hint: string;
  };
  analytics?: {
    configured: boolean;
    ga4_measurement_id: string;
    meta_pixel_id: string;
    has_meta_capi_token: boolean;
    meta_capi_token_hint: string;
  };
  meta_social?: {
    configured: boolean;
    page_id: string;
    instagram_account_id: string;
    has_page_access_token: boolean;
    page_access_token_hint: string;
  };
  sentry?: {
    configured: boolean;
    dsn_backend: string;
    dsn_frontend: string;
    environment: string;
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

// --- Workflow Run APIs ---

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

// --- Durable Background Job Queue & Lifecycle APIs ---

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

// --- Zoho & Integration Key Vault APIs ---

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

export async function fetchIntegrationCredentials(): Promise<IntegrationCredentialsResponse> {
  const { data } = await axiosInstance.get<IntegrationCredentialsResponse>(
    '/admin/integrations/credentials/',
  );
  return data;
}

export async function saveIntegrationCredentials(
  payload: Record<string, unknown>,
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
