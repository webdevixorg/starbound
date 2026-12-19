import axiosInstance from './AxiosInstance';
import { LOGIVIS_BRAND } from '@/config/brand';
import type { Product } from '@/types/types';

export type SocialPlatform = 'facebook' | 'instagram' | 'tiktok' | 'whatsapp';

export type CampaignGoal =
  | 'PRODUCT_SPOTLIGHT'
  | 'FLASH_SALE'
  | 'MAINTENANCE_TIP'
  | 'BUNDLE_DEAL'
  | 'NEW_ARRIVAL'
  | 'TRUST_PROOF';

export type CampaignTone =
  | 'TECHNICAL_TRUSTED'
  | 'HIGH_ENERGY'
  | 'EDUCATIONAL'
  | 'URGENT';

export type CampaignStatus = 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'ARCHIVED';

export interface FacebookCopy {
  caption: string;
  cta: string;
  hashtags: string[];
}

export interface InstagramCopy {
  caption: string;
  cta: string;
  hashtags: string[];
  carousel_slides: string[];
}

export interface TikTokCopy {
  hook: string;
  caption: string;
  script_beats: string[];
  hashtags: string[];
}

export interface WhatsAppCopy {
  message: string;
}

export interface SocialCopyBundle {
  facebook: FacebookCopy;
  instagram: InstagramCopy;
  tiktok: TikTokCopy;
  whatsapp: WhatsAppCopy;
}

export interface PostingTimeHint {
  platform: SocialPlatform;
  window: string;
  reason: string;
}

export interface SocialCampaignProductDetail {
  id: number;
  title: string;
  slug: string;
  sku: string;
  price: string;
  sale_price: string | null;
  stock_quantity: number;
}

export interface SocialCampaignRecord {
  id: string;
  title: string;
  product: number | null;
  product_detail?: SocialCampaignProductDetail | null;
  campaign_goal: CampaignGoal;
  tone: CampaignTone;
  target_vehicle: string;
  promo_code: string;
  utm_url: string;
  image_url: string;
  platforms: SocialPlatform[];
  generated_copy: SocialCopyBundle;
  status: CampaignStatus;
  scheduled_for: string | null;
  published_at: string | null;
  model_used: string;
  notes: string;
  created_by: number | null;
  created_by_username?: string;
  created_at: string;
  updated_at: string;
}

export interface GenerateSocialKitRequest {
  product_id?: number | null;
  product_slug?: string;
  product_sku?: string;
  campaign_goal: CampaignGoal;
  tone: CampaignTone;
  platforms: SocialPlatform[];
  target_vehicle?: string;
  promo_code?: string;
  custom_brief?: string;
  language?: 'en' | 'en_si';
}

export interface GenerateSocialKitResponse {
  campaign_title: string;
  utm_url: string;
  platforms: SocialPlatform[];
  generated_copy: SocialCopyBundle;
  creative_headline: string;
  creative_badge: string;
  product_summary?: {
    id: number;
    title: string;
    slug: string;
    sku: string;
    regular_price_lkr: number;
    effective_price_lkr: number;
    discount_percent: number;
    image_url: string;
  } | null;
  best_posting_times_ist: PostingTimeHint[];
  model_used: string;
  fallback_mode: boolean;
}

export const CAMPAIGN_GOAL_OPTIONS: Array<{
  value: CampaignGoal;
  label: string;
  description: string;
}> = [
  { value: 'PRODUCT_SPOTLIGHT', label: 'Product Spotlight', description: 'Highlight genuine quality & fitment' },
  { value: 'FLASH_SALE', label: 'Flash Sale / Discount', description: 'Drive urgency around a price drop' },
  { value: 'MAINTENANCE_TIP', label: 'Maintenance Tip', description: 'Educate Sri Lankan motorists & build trust' },
  { value: 'BUNDLE_DEAL', label: 'Service Bundle Deal', description: 'Promote multi-item parcel savings' },
  { value: 'NEW_ARRIVAL', label: 'New Arrival / Restock', description: 'Announce fresh OEM warehouse stock' },
  { value: 'TRUST_PROOF', label: 'Trust & Fitment Proof', description: 'Showcase verified chassis fitment & delivery' },
];

export const CAMPAIGN_TONE_OPTIONS: Array<{ value: CampaignTone; label: string }> = [
  { value: 'TECHNICAL_TRUSTED', label: 'Technical & Trusted' },
  { value: 'HIGH_ENERGY', label: 'High-Energy Promo' },
  { value: 'EDUCATIONAL', label: 'Educational / Mechanic Tip' },
  { value: 'URGENT', label: 'Urgent / Limited Stock' },
];

export const SRI_LANKA_VEHICLE_CHIPS = [
  'Toyota Aqua NHP10',
  'Honda Vezel RU3',
  'Honda Fit GP5',
  'Suzuki Wagon R MH34S/MH55S',
  'Toyota Prius ZVW30/ZVW50',
  'Toyota Axio NKE165',
  'All Sri Lankan Vehicles',
];

export const SRI_LANKA_PEAK_POSTING_TIMES: PostingTimeHint[] = [
  {
    platform: 'facebook',
    window: '12:30 PM – 1:30 PM & 7:30 PM – 9:30 PM (IST)',
    reason: 'Lunch break & evening commute peak for Sri Lankan car club groups.',
  },
  {
    platform: 'instagram',
    window: '6:30 PM – 9:00 PM (IST) & Sat 9:30 AM – 11:30 AM',
    reason: 'Highest carousel save rate during evening browsing and weekend car care prep.',
  },
  {
    platform: 'tiktok',
    window: '7:00 PM – 10:00 PM (IST)',
    reason: 'Strongest watch completion for 15–20s automotive parts & maintenance clips.',
  },
  {
    platform: 'whatsapp',
    window: '9:00 AM – 11:00 AM & 5:30 PM – 7:00 PM (IST)',
    reason: 'Peak status views and immediate fitment inquiry conversions.',
  },
];

export interface HashtagPack {
  id: string;
  name: string;
  category: string;
  tags: string[];
}

export const SRI_LANKA_HASHTAG_PACKS: HashtagPack[] = [
  {
    id: 'core-brand',
    name: 'Logivis Core Brand',
    category: 'Always Include',
    tags: [
      '#LogivisAutomotive',
      '#LogivisLK',
      '#GenuineAutoParts',
      '#AutoPartsLK',
      '#IslandWideDeliveryLK',
      '#SriLankaMotorists',
    ],
  },
  {
    id: 'hybrid-jdm',
    name: 'Hybrid & JDM Owners LK',
    category: 'Toyota & Honda',
    tags: [
      '#ToyotaAquaLK',
      '#HondaVezelLK',
      '#HondaFitLK',
      '#ToyotaPriusLK',
      '#HybridSriLanka',
      '#JDMSriLanka',
      '#SriLankaCars',
    ],
  },
  {
    id: 'kei-suzuki',
    name: 'Suzuki & City Commuters',
    category: 'Wagon R / Alto / Swift',
    tags: [
      '#WagonRLK',
      '#SuzukiSriLanka',
      '#AltoLK',
      '#SwiftLK',
      '#ColomboTraffic',
      '#CarMaintenanceLK',
    ],
  },
  {
    id: 'car-care',
    name: 'Car Care & Detailing',
    category: 'Showroom Finish',
    tags: [
      '#CarDetailingLK',
      '#CarWashSriLanka',
      '#CeramicCoatingLK',
      '#SonaxLK',
      '#Soft99LK',
      '#WeekendDetail',
      '#ColomboCars',
    ],
  },
  {
    id: 'monsoon-safety',
    name: 'Monsoon, Brakes & Visibility',
    category: 'Safety Critical',
    tags: [
      '#MonsoonDrivingLK',
      '#BrakeSafety',
      '#WiperBladesLK',
      '#OSRAMLK',
      '#SafeDrivingSriLanka',
      '#RoadsideReady',
    ],
  },
];

export function buildTrackedUtmUrl(options: {
  pathOrSlug?: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  promoCode?: string;
}): string {
  const base = LOGIVIS_BRAND.domain.replace(/\/$/, '');
  const rawPath = (options.pathOrSlug || '/shop').trim();
  const normalizedPath = rawPath.startsWith('http')
    ? rawPath
    : rawPath.startsWith('/')
      ? `${base}${rawPath}`
      : `${base}/shop/${rawPath}`;

  try {
    const url = new URL(normalizedPath);
    if (options.utmSource.trim()) {
      url.searchParams.set('utm_source', options.utmSource.trim().toLowerCase());
    }
    if (options.utmMedium.trim()) {
      url.searchParams.set('utm_medium', options.utmMedium.trim().toLowerCase());
    }
    if (options.utmCampaign.trim()) {
      const slug = options.utmCampaign
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 48);
      if (slug) url.searchParams.set('utm_campaign', slug);
    }
    if (options.promoCode && options.promoCode.trim()) {
      url.searchParams.set('promo', options.promoCode.trim().toUpperCase());
    }
    return url.toString();
  } catch {
    return `${base}/shop`;
  }
}

export function buildWhatsAppOrderLink(options: {
  productTitle?: string;
  sku?: string;
  promoCode?: string;
  targetVehicle?: string;
  customNote?: string;
}): string {
  const lines = ['Hi Logivis Automotive, I saw your social post and would like to order / confirm fitment.'];
  if (options.productTitle) lines.push(`Product: ${options.productTitle}`);
  if (options.sku) lines.push(`SKU: ${options.sku}`);
  if (options.targetVehicle) lines.push(`Vehicle: ${options.targetVehicle}`);
  if (options.promoCode) lines.push(`Promo Code: ${options.promoCode.toUpperCase()}`);
  if (options.customNote) lines.push(options.customNote);
  lines.push('My Chassis Code: ');
  return `https://wa.me/${LOGIVIS_BRAND.whatsappNumber}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function formatFullPlatformPost(
  platform: SocialPlatform,
  copy: SocialCopyBundle,
  utmUrl?: string
): string {
  if (platform === 'facebook') {
    const tags = (copy.facebook.hashtags || []).join(' ');
    return [copy.facebook.caption, copy.facebook.cta, tags].filter(Boolean).join('\n\n');
  }
  if (platform === 'instagram') {
    const tags = (copy.instagram.hashtags || []).join(' ');
    return [copy.instagram.caption, copy.instagram.cta, tags].filter(Boolean).join('\n\n');
  }
  if (platform === 'tiktok') {
    const tags = (copy.tiktok.hashtags || []).join(' ');
    return [copy.tiktok.caption, tags].filter(Boolean).join('\n\n');
  }
  const msg = copy.whatsapp.message || '';
  if (utmUrl && !msg.includes(utmUrl)) {
    return `${msg}\n\n${utmUrl}`;
  }
  return msg;
}

export function generateLocalFallbackKit(
  product: Product | null,
  req: GenerateSocialKitRequest
): GenerateSocialKitResponse {
  const itemName =
    product?.title || (req.custom_brief?.trim().slice(0, 72) || 'Genuine Automotive Essentials');
  const vehicle = req.target_vehicle?.trim() || 'Toyota, Honda, Nissan & Suzuki';
  const regularPrice = product ? Number(product.price || 0) : 0;
  const salePrice = product?.sale_price ? Number(product.sale_price) : 0;
  const effPrice = salePrice > 0 && salePrice < regularPrice ? salePrice : regularPrice;
  const discountPct =
    regularPrice > 0 && effPrice > 0 && effPrice < regularPrice
      ? Math.round(((regularPrice - effPrice) / regularPrice) * 100)
      : 0;

  const utmUrl = buildTrackedUtmUrl({
    pathOrSlug: product?.slug ? `/shop/${product.slug}` : '/shop',
    utmSource: 'social',
    utmMedium: 'organic_social',
    utmCampaign: `${req.campaign_goal.toLowerCase()}_${product?.slug || 'logivis'}`,
    promoCode: req.promo_code,
  });

  const priceLine =
    effPrice > 0
      ? discountPct > 0
        ? `Now Rs. ${Math.round(effPrice).toLocaleString()} (was Rs. ${Math.round(regularPrice).toLocaleString()} — Save ${discountPct}%)`
        : `Rs. ${Math.round(effPrice).toLocaleString()}`
      : 'Authentic OEM & Tier-1 Quality';

  const promoLine = req.promo_code?.trim()
    ? `Use code ${req.promo_code.trim().toUpperCase()} at checkout for extra savings!`
    : '';
  const siLine = req.language === 'en_si' ? ' ලංකාව පුරා දින 1-2න් නිවසටම!' : '';

  const tags = [
    '#LogivisAutomotive',
    '#SriLankaCars',
    '#AutoPartsLK',
    '#GenuineAutoParts',
    '#CarMaintenanceLK',
    '#ColomboCars',
    '#IslandWideDeliveryLK',
    '#SriLankaMotorists',
  ];

  const badge =
    req.campaign_goal === 'FLASH_SALE'
      ? discountPct > 0
        ? `SAVE ${discountPct}%`
        : 'FLASH OFFER'
      : req.campaign_goal === 'MAINTENANCE_TIP'
        ? 'MECHANIC TIP'
        : req.campaign_goal === 'BUNDLE_DEAL'
          ? 'SERVICE BUNDLE'
          : req.campaign_goal === 'NEW_ARRIVAL'
            ? 'FRESH STOCK'
            : '100% GENUINE OEM';

  return {
    campaign_title: `${itemName} — ${req.campaign_goal.replace(/_/g, ' ')}`,
    utm_url: utmUrl,
    platforms: req.platforms,
    creative_headline: itemName.slice(0, 60),
    creative_badge: badge,
    best_posting_times_ist: SRI_LANKA_PEAK_POSTING_TIMES,
    model_used: 'local-template',
    fallback_mode: true,
    generated_copy: {
      facebook: {
        caption: [
          `Upgrade your ride with 100% genuine ${itemName}.${siLine}`,
          '',
          `✓ Compatible: ${vehicle}`,
          `✓ Price: ${priceLine}`,
          '✓ 1–2 Business Day Island-Wide Courier (Free over Rs. 5,000)',
          `✓ WhatsApp Fitment Desk: ${LOGIVIS_BRAND.phoneDisplay}`,
          promoLine ? `\n🎟️ ${promoLine}` : '',
          `\n👉 Order online: ${utmUrl}`,
        ]
          .filter((l) => l !== '')
          .join('\n'),
        cta: 'Shop Genuine Parts on Logivis.com',
        hashtags: tags,
      },
      instagram: {
        caption: [
          `Keep your ${vehicle} running like factory-new with ${itemName}.`,
          `${priceLine}. 100% Genuine Guarantee • 1–2 Day Island-Wide Courier across Sri Lanka.`,
          promoLine,
          `Tap link in bio or WhatsApp ${LOGIVIS_BRAND.phoneDisplay} with your chassis code.`,
        ]
          .filter(Boolean)
          .join('\n\n'),
        cta: 'DM your chassis code or tap Link in Bio',
        hashtags: [...tags, '#CarCareLK'],
        carousel_slides: [
          `Slide 1: ${itemName}`,
          `Slide 2: Verified Fitment for ${vehicle}`,
          `Slide 3: ${priceLine}`,
          `Slide 4: 1–2 Day Island-Wide Delivery • ${LOGIVIS_BRAND.phoneDisplay}`,
        ],
      },
      tiktok: {
        hook: `Driving a ${vehicle.split(',')[0].trim()} in Sri Lanka? Never risk fake parts — check this out!`,
        caption: `${itemName} — ${priceLine}. 100% genuine with 1–2 day island-wide courier across Sri Lanka. ${promoLine}`,
        script_beats: [
          `0–3s (Hook): Close-up unboxing of ${itemName} with bold text: "${badge}"`,
          `3–8s (Problem): Why Sri Lankan traffic, heat & dust demand authentic parts for ${vehicle}`,
          `8–15s (Proof): Highlight OEM details & pricing (${priceLine})`,
          `15–20s (CTA): "Order at logivis.com or WhatsApp ${LOGIVIS_BRAND.phoneDisplay} with your chassis code!"`,
        ],
        hashtags: [...tags.slice(0, 6), '#CarTokLK', '#SriLankaTikTok'],
      },
      whatsapp: {
        message: [
          `🚗 *Logivis Automotive — ${itemName}*`,
          '',
          `• *Compatible:* ${vehicle}`,
          `• *Price:* ${priceLine}`,
          promoLine ? `• *Promo:* ${promoLine}` : '',
          '• *Delivery:* 1–2 Business Days Island-Wide (Free over Rs. 5,000)',
          '',
          `🛒 Order directly: ${utmUrl}`,
          '📲 Reply with your *chassis code* for instant fitment confirmation!',
        ]
          .filter((l) => l !== '')
          .join('\n'),
      },
    },
  };
}

// ============================================================================
// Admin Social Media Marketing API Calls
// ============================================================================

export async function generateSocialKit(
  payload: GenerateSocialKitRequest
): Promise<GenerateSocialKitResponse> {
  const res = await axiosInstance.post<GenerateSocialKitResponse>(
    '/admin/social-marketing/generate/',
    payload,
    { skipGlobalToast: true } as any
  );
  return res.data;
}

export async function fetchSocialCampaigns(params?: {
  status?: CampaignStatus | 'ALL';
  search?: string;
}): Promise<SocialCampaignRecord[]> {
  const res = await axiosInstance.get<SocialCampaignRecord[]>('/admin/social-campaigns/', {
    params,
    skipGlobalToast: true,
  } as any);
  return Array.isArray(res.data) ? res.data : [];
}

export async function createSocialCampaign(
  payload: Partial<SocialCampaignRecord>
): Promise<SocialCampaignRecord> {
  const res = await axiosInstance.post<SocialCampaignRecord>(
    '/admin/social-campaigns/',
    payload
  );
  return res.data;
}

export async function updateSocialCampaign(
  id: string,
  payload: Partial<SocialCampaignRecord>
): Promise<SocialCampaignRecord> {
  const res = await axiosInstance.patch<SocialCampaignRecord>(
    `/admin/social-campaigns/${id}/`,
    payload
  );
  return res.data;
}

export async function deleteSocialCampaign(id: string): Promise<void> {
  await axiosInstance.delete(`/admin/social-campaigns/${id}/`);
}

export async function markSocialCampaignPublished(
  id: string
): Promise<SocialCampaignRecord> {
  const res = await axiosInstance.post<SocialCampaignRecord>(
    `/admin/social-campaigns/${id}/mark-published/`,
    {}
  );
  return res.data;
}

export async function duplicateSocialCampaign(
  id: string
): Promise<SocialCampaignRecord> {
  const res = await axiosInstance.post<SocialCampaignRecord>(
    `/admin/social-campaigns/${id}/duplicate/`,
    {}
  );
  return res.data;
}

// ============================================================================
// Admin AI Short-Form Detailing Video Studio (9:16 Shorts / TikTok / Reels)
// ============================================================================

export type SocialVideoJobStatus =
  | 'QUEUED'
  | 'PREPARING'
  | 'GENERATING_BASE'
  | 'EXTENDING'
  | 'UPLOADING'
  | 'COMPLETED'
  | 'FAILED';

export interface DetailingServicePreset {
  key: string;
  label: string;
}

export interface DetailingCategoryPreset {
  key: string;
  label: string;
  short_desc: string;
  services: DetailingServicePreset[];
}

export interface SocialVideoPresetsResponse {
  model: string;
  categories: DetailingCategoryPreset[];
  settings: Array<{ key: string; label: string }>;
  hand_styles: Array<{ key: string; label: string }>;
  durations: number[];
  resolutions: Array<{ key: '720p' | '1080p'; label: string }>;
}

export interface SocialVideoGenerateRequest {
  product_id?: number | null;
  product_slug?: string;
  product_image_url?: string;
  category_key: string;
  service_key: string;
  target_vehicle?: string;
  sri_lanka_setting?: string;
  hand_style?: string;
  duration_seconds: number;
  resolution: '720p' | '1080p';
  include_text_overlay?: boolean;
  custom_notes?: string;
  segment_1_prompt_override?: string;
  segment_2_prompt_override?: string;
}

export interface SocialVideoPromptPreviewResponse {
  title: string;
  product_image_url: string;
  segment_1_prompt: string;
  segment_2_prompt: string;
  duration_seconds: number;
  aspect_ratio: string;
}

export interface SocialVideoJobRecord {
  id: string;
  title: string;
  product: number | null;
  product_detail?: SocialCampaignProductDetail | null;
  category_key: string;
  service_key: string;
  target_vehicle: string;
  sri_lanka_setting: string;
  hand_style: string;
  duration_seconds: number;
  resolution: '720p' | '1080p';
  aspect_ratio: string;
  include_text_overlay: boolean;
  custom_notes: string;
  product_image_url: string;
  segment_1_prompt: string;
  segment_2_prompt: string;
  status: SocialVideoJobStatus;
  progress_percent: number;
  progress_stage: string;
  model_used: string;
  video_url: string;
  file_size_bytes: number;
  error_message: string;
  created_by: number | null;
  created_by_username?: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export const DEFAULT_DETAILING_VIDEO_PRESETS: SocialVideoPresetsResponse = {
  model: 'gemini-omni-1.2-flash',
  categories: [
    {
      key: 'exterior_detailing',
      label: '1. Exterior Detailing',
      short_desc: 'Wash, decontamination, clay bar & exterior shine',
      services: [
        { key: 'snow_foam_hand_wash', label: 'Snow foam wash & hand wash' },
        { key: 'wheel_tyre_cleaning', label: 'Wheel & tyre cleaning' },
        { key: 'tar_iron_removal', label: 'Tar & iron contamination removal' },
        { key: 'clay_bar_treatment', label: 'Clay bar treatment' },
        { key: 'paint_decontamination', label: 'Paint decontamination' },
        { key: 'wax_sealant_application', label: 'Wax or sealant application' },
      ],
    },
    {
      key: 'paint_correction',
      label: '2. Paint Correction',
      short_desc: 'Swirl removal, light scratch reduction & gloss restoration',
      services: [
        { key: 'swirl_mark_removal', label: 'Removal of swirl marks' },
        { key: 'light_scratch_reduction', label: 'Reduction of light scratches' },
        { key: 'machine_polishing', label: 'Machine polishing' },
        { key: 'paint_gloss_restoration', label: 'Restoration of paint gloss' },
      ],
    },
    {
      key: 'paint_protection',
      label: '3. Paint Protection',
      short_desc: 'Carnauba wax, synthetic sealant, ceramic coating & PPF',
      services: [
        { key: 'carnauba_wax', label: 'Carnauba wax' },
        { key: 'synthetic_paint_sealant', label: 'Synthetic paint sealant' },
        { key: 'ceramic_coating', label: 'Ceramic coating' },
        { key: 'paint_protection_film', label: 'Paint Protection Film (PPF)' },
      ],
    },
    {
      key: 'interior_detailing',
      label: '4. Interior Detailing',
      short_desc: 'Right-hand-drive cabin cleaning, leather, dash & odour care',
      services: [
        { key: 'deep_vacuuming', label: 'Deep vacuuming' },
        { key: 'seat_carpet_shampooing', label: 'Seat & carpet shampooing' },
        { key: 'leather_cleaning_conditioning', label: 'Leather cleaning & conditioning' },
        { key: 'dashboard_trim_restoration', label: 'Dashboard & trim restoration' },
        { key: 'odour_removal', label: 'Odour removal' },
      ],
    },
    {
      key: 'engine_bay_detailing',
      label: '5. Engine Bay Detailing',
      short_desc: 'Safe cleaning, degreasing & factory satin dressing',
      services: [
        { key: 'safe_engine_bay_cleaning', label: 'Safe engine-bay cleaning' },
        { key: 'engine_degreasing', label: 'Engine degreasing' },
        { key: 'plastic_rubber_dressing', label: 'Plastic & rubber dressing' },
      ],
    },
  ],
  settings: [
    { key: 'shaded_driveway', label: 'Sri Lankan Shaded Home Driveway' },
    { key: 'colombo_detailing_bay', label: 'Sri Lankan Detailing Bay' },
    { key: 'tropical_morning_courtyard', label: 'Morning Courtyard (Golden Light)' },
  ],
  hand_styles: [
    { key: 'black_nitrile_gloves', label: 'Black Nitrile Gloves (Pro Detailer)' },
    { key: 'natural_bare_hands', label: 'Natural Bare Hands (DIY Enthusiast)' },
  ],
  durations: [20, 22, 25],
  resolutions: [
    { key: '720p', label: '720p Vertical HD (720×1280 — Faster)' },
    { key: '1080p', label: '1080p Vertical Full HD (1080×1920 — Sharpest)' },
  ],
};

export async function fetchVideoPresets(): Promise<SocialVideoPresetsResponse> {
  const res = await axiosInstance.get<SocialVideoPresetsResponse>(
    '/admin/social-videos/presets/',
    { skipGlobalToast: true } as any
  );
  return res.data;
}

export async function previewSocialVideoPrompt(
  payload: SocialVideoGenerateRequest
): Promise<SocialVideoPromptPreviewResponse> {
  const res = await axiosInstance.post<SocialVideoPromptPreviewResponse>(
    '/admin/social-videos/preview-prompt/',
    payload,
    { skipGlobalToast: true } as any
  );
  return res.data;
}

export async function fetchSocialVideoJobs(
  status?: SocialVideoJobStatus | 'ALL'
): Promise<SocialVideoJobRecord[]> {
  const res = await axiosInstance.get<SocialVideoJobRecord[]>('/admin/social-videos/', {
    params: status && status !== 'ALL' ? { status } : undefined,
    skipGlobalToast: true,
  } as any);
  return Array.isArray(res.data) ? res.data : [];
}

export async function fetchSocialVideoJob(id: string): Promise<SocialVideoJobRecord> {
  const res = await axiosInstance.get<SocialVideoJobRecord>(`/admin/social-videos/${id}/`, {
    skipGlobalToast: true,
  } as any);
  return res.data;
}

export async function createSocialVideoJob(
  payload: SocialVideoGenerateRequest
): Promise<SocialVideoJobRecord> {
  const res = await axiosInstance.post<SocialVideoJobRecord>('/admin/social-videos/', payload);
  return res.data;
}

export async function retrySocialVideoJob(id: string): Promise<SocialVideoJobRecord> {
  const res = await axiosInstance.post<SocialVideoJobRecord>(
    `/admin/social-videos/${id}/retry/`,
    {}
  );
  return res.data;
}

export async function deleteSocialVideoJob(id: string): Promise<void> {
  await axiosInstance.delete(`/admin/social-videos/${id}/`);
}
