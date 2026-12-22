import axiosInstance from './AxiosInstance';
import { extractApiError } from './apiUtils';

export { extractApiError };

export interface PublicIntegrationConfig {
  payments: {
    payhere: { enabled: boolean; sandbox: boolean };
    koko: { enabled: boolean; sandbox: boolean };
    mintpay: { enabled: boolean; sandbox: boolean };
  };
  google_oauth: {
    enabled: boolean;
    client_id: string;
  };
  analytics: {
    ga4_measurement_id: string;
    meta_pixel_id: string;
  };
  sentry: {
    dsn: string;
    environment: string;
  };
  messaging: {
    whatsapp_enabled: boolean;
    sms_enabled: boolean;
    sms_provider: string;
  };
}

export interface GatewayPaymentInitResponse {
  gateway: 'payhere' | 'koko' | 'mintpay';
  mode: 'form_post' | 'redirect';
  sandbox: boolean;
  action_url: string;
  fields: Record<string, string>;
}

let cachedPublicConfigPromise: Promise<PublicIntegrationConfig | null> | null = null;

export function fetchPublicIntegrationConfig(force = false): Promise<PublicIntegrationConfig | null> {
  if (!force && cachedPublicConfigPromise) {
    return cachedPublicConfigPromise;
  }
  cachedPublicConfigPromise = axiosInstance
    .get<PublicIntegrationConfig>('/public/integrations/config/')
    .then((res) => res.data)
    .catch(() => null);
  return cachedPublicConfigPromise;
}

export async function initiateGatewayPayment(
  orderId: number | string,
  gateway: 'payhere' | 'koko' | 'mintpay',
): Promise<GatewayPaymentInitResponse> {
  const frontendUrl =
    typeof window !== 'undefined' ? window.location.origin : process.env.NEXT_PUBLIC_WEBSITE_URL;
  const { data } = await axiosInstance.post<GatewayPaymentInitResponse>('/payments/initiate/', {
    order_id: orderId,
    gateway,
    frontend_url: frontendUrl,
  });
  return data;
}

/**
 * Submit a signed HTML POST form directly to PayHere, Koko, or Mintpay checkout URL.
 */
export function submitGatewayFormPost(actionUrl: string, fields: Record<string, string>): void {
  if (typeof document === 'undefined') return;
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = actionUrl;
  form.style.display = 'none';

  Object.entries(fields).forEach(([key, value]) => {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = key;
    input.value = String(value ?? '');
    form.appendChild(input);
  });

  document.body.appendChild(form);
  form.submit();
}

export async function sendPhoneOtp(
  phone: string,
  purpose = 'cod_verify',
): Promise<{ sent: boolean; channel: string; dry_run: boolean; phone: string }> {
  const { data } = await axiosInstance.post('/messaging/otp/send/', { phone, purpose });
  return data;
}

export async function verifyPhoneOtp(
  phone: string,
  code: string,
  purpose = 'cod_verify',
): Promise<{ verified: boolean }> {
  const { data } = await axiosInstance.post('/messaging/otp/verify/', { phone, code, purpose });
  return data;
}

export async function sendWhatsAppTest(payload: {
  to_phone: string;
  message?: string;
  template_name?: string;
  language_code?: string;
}): Promise<{ dry_run: boolean; to: string; message_id: string }> {
  const { data } = await axiosInstance.post('/admin/integrations/whatsapp/send-test/', payload);
  return data;
}

export async function registerWhatsAppPhone(pin: string): Promise<{
  registered: boolean;
  phone_number_id: string;
}> {
  const { data } = await axiosInstance.post('/admin/integrations/whatsapp/register/', { pin });
  return data;
}

export interface WhatsAppTemplateItem {
  name: string;
  status: string;
  category: string;
  language: string;
}

export async function fetchWhatsAppTemplates(): Promise<{
  templates: WhatsAppTemplateItem[];
  detail?: string;
}> {
  const { data } = await axiosInstance.get('/admin/integrations/whatsapp/templates/');
  return data;
}

export async function createWhatsAppUtilityTemplate(payload?: {
  name?: string;
  language?: string;
  body_text?: string;
}): Promise<{
  created: boolean;
  already_exists?: boolean;
  name: string;
  language: string;
  status: string;
  category: string;
}> {
  const { data } = await axiosInstance.post('/admin/integrations/whatsapp/templates/', payload || {});
  return data;
}

export async function sendSmsTest(payload: {
  to_phone: string;
  message: string;
}): Promise<{ dry_run: boolean; provider: string; to: string; response?: unknown }> {
  const { data } = await axiosInstance.post('/admin/integrations/sms/send-test/', payload);
  return data;
}

export async function signInWithGoogleCredential(credential: string): Promise<{
  access: string;
  refresh: string;
  user: unknown;
  created?: boolean;
}> {
  const { data } = await axiosInstance.post('/auth/google/', { credential });
  return data;
}

export async function testMetaSocialConnection(): Promise<{
  ok: boolean;
  page_id: string;
  page_name: string;
  instagram_account_id: string;
  instagram_username: string;
}> {
  const { data } = await axiosInstance.post('/admin/integrations/meta-social/test/');
  return data;
}

export async function publishMetaSocialPost(payload: {
  target: 'facebook' | 'instagram' | 'both';
  message: string;
  image_url?: string;
  link?: string;
  scheduled_for?: string;
  campaign_id?: string;
}): Promise<{
  published: boolean;
  results: Record<string, { platform: string; post_id: string; scheduled?: boolean }>;
}> {
  const { data } = await axiosInstance.post('/admin/integrations/meta-social/publish/', payload);
  return data;
}

export async function testBackendSentry(): Promise<{ ok: boolean; event_id: string }> {
  const { data } = await axiosInstance.post('/admin/integrations/sentry/test/');
  return data;
}

export async function relayMetaCapiEvent(payload: {
  event_name: 'PageView' | 'ViewContent' | 'AddToCart' | 'InitiateCheckout' | 'Purchase' | 'Lead';
  event_id?: string;
  event_source_url?: string;
  email?: string;
  phone?: string;
  value?: number;
  currency?: string;
  order_id?: string;
  content_ids?: string[];
}): Promise<void> {
  try {
    await axiosInstance.post('/analytics/meta-event/', payload);
  } catch {
    // Non-blocking analytics relay
  }
}
