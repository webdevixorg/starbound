import axiosInstance from './AxiosInstance';
import axiosInstanceNoAuth from './AxiosInstanceNoAuth';

export interface SupportedGeminiModel {
  value: string;
  label: string;
}

export interface AIConfigurationRecord {
  id: string;
  provider: string;
  key_name: string;
  encrypted_api_key: string; // Always masked on read, e.g., AIzaSy...9xQp
  key_hint: string;
  model_name: string;
  resolved_model_name: string;
  is_active: boolean;
  daily_token_limit: number;
  usage_count: number;
  usage_percent: number;
  usage_reset_date: string;
  last_tested_at: string | null;
  last_test_status: string;
  last_test_latency_ms: number | null;
  created_at: string;
  updated_at: string;
}

export interface AIAuditLogRecord {
  id: string;
  config: string;
  config_key_name: string;
  action: 'CREATED' | 'ROTATED' | 'ACTIVATED' | 'DEACTIVATED' | 'TESTED';
  performed_by: number | null;
  performed_by_username: string;
  details: Record<string, any>;
  timestamp: string;
}

export interface AIConfigListResponse {
  results: AIConfigurationRecord[];
  audit_logs: AIAuditLogRecord[];
  supported_models: SupportedGeminiModel[];
}

export interface AITestResult {
  ok: boolean;
  status: 'PASSED' | 'FAILED';
  latency_ms: number;
  model_used: string;
  tokens_used: number;
  reply_preview?: string;
  error?: string;
  config?: AIConfigurationRecord;
}

export interface ProductBundleItem {
  id?: number;
  slug?: string;
  image?: string;
  sku: string;
  name: string;
  regular_price_lkr: number;
}

export interface BundleOffer {
  is_available: boolean;
  bundle_id?: string;
  title?: string;
  savings_label?: string;
  discounted_total_lkr?: number;
  promo_code?: string;
  items?: ProductBundleItem[];
}

export interface SocialShareCardPayload {
  should_display: boolean;
  share_title?: string;
  share_summary?: string;
  share_url?: string;
  promo_code?: string;
  platforms?: string[];
}

export interface TierStatus {
  level: 1 | 2 | 3;
  label: string;
  discount_percent: number;
  express_delivery_subsidized: boolean;
  items_to_next_tier: number;
  next_tier_hint: string;
}

export interface AIChatResponse {
  reply_text: string;
  bundle_offer: BundleOffer;
  social_share_card: SocialShareCardPayload;
  social_proof_badge: string;
  tier_status: TierStatus;
  model_used: string;
  fallback_mode?: boolean;
}

export interface ExitVoucherInfo {
  rule_name: string;
  promo_code: string;
  discount_percent: number;
  threshold_amount_lkr: number;
}

export interface PersonalizedPitch {
  headline: string;
  vehicle_label: string;
  mechanic_tip: string;
  value_points: string[];
  exit_voucher: ExitVoucherInfo | null;
}

export interface AIPromotionsResponse {
  bundle_offer: BundleOffer;
  social_share_card: SocialShareCardPayload;
  social_proof_badge: string;
  tier_status: TierStatus;
  personalized_pitch?: PersonalizedPitch;
  trigger_prompts: {
    dwell: string;
    add_to_cart: string;
    exit_intent: string;
  };
}

export interface PromoValidationResponse {
  valid: boolean;
  promo_code: string;
  subtotal_lkr?: number;
  discount_lkr: number;
  total_lkr?: number;
  applied_label: string;
  message: string;
  tier_status: TierStatus;
  express_delivery_subsidized: boolean;
}

export interface PromotionRuleRecord {
  id: string;
  rule_name: string;
  rule_type: 'TIERED' | 'SOCIAL_SHARE' | 'EXIT_INTENT';
  promo_code: string;
  min_items: number;
  threshold_amount_lkr: string;
  discount_value_lkr: string;
  discount_percentage: string;
  is_active: boolean;
  created_at: string;
}

export interface ProductBundleRecord {
  id: string;
  bundle_name: string;
  trigger_product: number;
  trigger_product_detail?: {
    id: number;
    title: string;
    sku: string;
    price: string;
  };
  bundled_products: number[];
  bundled_products_detail?: Array<{
    id: number;
    title: string;
    sku: string;
    price: string;
  }>;
  discount_percentage: string;
  fixed_discount_lkr: string;
  promo_code: string;
  is_active: boolean;
  active_from: string;
  active_until: string | null;
}

// ============================================================================
// Admin API Key & Promotional Control Plane (Superadmin JWT Required)
// ============================================================================

export async function fetchAIConfigurations(): Promise<AIConfigListResponse> {
  const res = await axiosInstance.get<AIConfigListResponse>('/admin/ai-config/');
  return res.data;
}

export async function createAIConfiguration(payload: {
  key_name: string;
  encrypted_api_key: string;
  model_name: string;
  daily_token_limit: number;
  is_active: boolean;
  verify_before_save?: boolean;
}): Promise<AIConfigurationRecord> {
  const res = await axiosInstance.post<AIConfigurationRecord>('/admin/ai-config/', payload);
  return res.data;
}

export async function updateAIConfiguration(
  id: string,
  payload: Partial<{
    key_name: string;
    encrypted_api_key: string;
    model_name: string;
    daily_token_limit: number;
    is_active: boolean;
  }>
): Promise<AIConfigurationRecord> {
  const res = await axiosInstance.patch<AIConfigurationRecord>(`/admin/ai-config/${id}/`, payload);
  return res.data;
}

export async function deleteAIConfiguration(id: string): Promise<void> {
  await axiosInstance.delete(`/admin/ai-config/${id}/`);
}

export async function testAIConfiguration(id: string): Promise<AITestResult> {
  try {
    const res = await axiosInstance.post<AITestResult>(
      `/admin/ai-config/${id}/test/`,
      {},
      { skipGlobalToast: true } as any
    );
    return res.data;
  } catch (err: any) {
    if (err?.response?.data) {
      return err.response.data as AITestResult;
    }
    throw err;
  }
}

export async function fetchPromotionRules(): Promise<PromotionRuleRecord[]> {
  const res = await axiosInstance.get<PromotionRuleRecord[]>('/admin/ai-promotions/');
  return Array.isArray(res.data) ? res.data : [];
}

export async function updatePromotionRule(
  id: string,
  payload: Partial<PromotionRuleRecord>
): Promise<PromotionRuleRecord> {
  const res = await axiosInstance.patch<PromotionRuleRecord>(`/admin/ai-promotions/${id}/`, payload);
  return res.data;
}

export async function fetchProductBundles(): Promise<ProductBundleRecord[]> {
  const res = await axiosInstance.get<ProductBundleRecord[]>('/admin/ai-bundles/');
  return Array.isArray(res.data) ? res.data : [];
}

// ============================================================================
// Storefront AI Sales Assistant & Promotional Engine (Public / Rate-Limited)
// ============================================================================

export async function sendAIChatMessage(payload: {
  product_id?: number;
  product_slug?: string;
  product_sku?: string;
  session_id: string;
  message?: string;
  trigger_type?: 'chat' | 'dwell' | 'add_to_cart' | 'exit_intent';
  cart_items?: Array<{ id?: number; name?: string; price: number; quantity: number }>;
  selected_vehicle?: { brand?: string; model?: string; engine?: string; chassisCode?: string } | null;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
}): Promise<AIChatResponse> {
  const res = await axiosInstanceNoAuth.post<AIChatResponse>('/ai/chat/', payload);
  return res.data;
}

export async function fetchAIPromotions(payload: {
  product_id?: number;
  product_slug?: string;
  product_sku?: string;
  trigger_type?: 'init' | 'dwell' | 'add_to_cart' | 'exit_intent';
  cart_items?: Array<{ id?: number; name?: string; price: number; quantity: number }>;
  selected_vehicle?: { brand?: string; model?: string; engine?: string; chassisCode?: string } | null;
}): Promise<AIPromotionsResponse> {
  const res = await axiosInstanceNoAuth.post<AIPromotionsResponse>('/ai/promotions/', payload);
  return res.data;
}

export async function validateAIPromoCode(payload: {
  promo_code?: string;
  cart_items?: Array<{ id?: number; name?: string; price: number; quantity: number }>;
  subtotal_lkr?: number;
}): Promise<PromoValidationResponse> {
  const res = await axiosInstanceNoAuth.post<PromoValidationResponse>(
    '/ai/promotions/validate/',
    payload
  );
  return res.data;
}
