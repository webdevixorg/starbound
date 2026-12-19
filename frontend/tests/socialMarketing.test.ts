import {
  DEFAULT_DETAILING_VIDEO_PRESETS,
  SRI_LANKA_HASHTAG_PACKS,
  SRI_LANKA_PEAK_POSTING_TIMES,
  buildTrackedUtmUrl,
  buildWhatsAppOrderLink,
  formatFullPlatformPost,
  generateLocalFallbackKit,
} from '@/services/apiSocialMarketing';
import type { Product } from '@/types/types';

describe('Admin Social Media Marketing Helpers', () => {
  it('builds tracked UTM URLs with normalized campaign slug and promo code', () => {
    const url = buildTrackedUtmUrl({
      pathOrSlug: '/shop/toyota-aqua-brake-pads',
      utmSource: 'Facebook',
      utmMedium: 'Paid_Social',
      utmCampaign: 'Monsoon Safety 2026!',
      promoCode: 'crew5',
    });

    expect(url).toContain('https://logivis.com/shop/toyota-aqua-brake-pads');
    expect(url).toContain('utm_source=facebook');
    expect(url).toContain('utm_medium=paid_social');
    expect(url).toContain('utm_campaign=monsoon_safety_2026');
    expect(url).toContain('promo=CREW5');
  });

  it('builds pre-filled Click-to-WhatsApp order links using Logivis number', () => {
    const link = buildWhatsAppOrderLink({
      productTitle: 'Honda Genuine Oil Filter',
      sku: '15400-RAF-T01',
      promoCode: 'CREW5',
      targetVehicle: 'Honda Vezel RU3',
    });

    expect(link).toContain('https://wa.me/94773700121?text=');
    expect(decodeURIComponent(link)).toContain('Honda Genuine Oil Filter');
    expect(decodeURIComponent(link)).toContain('15400-RAF-T01');
    expect(decodeURIComponent(link)).toContain('CREW5');
    expect(decodeURIComponent(link)).toContain('Honda Vezel RU3');
  });

  it('generates complete 4-platform Logivis fallback kit with LKR pricing', () => {
    const sampleProduct = {
      id: 42,
      title: 'MK Kashiyama Ceramic Brake Pads',
      slug: 'mk-kashiyama-brake-pads',
      sku: 'D2268M-02',
      price: 12500,
      sale_price: 10500,
      stock_quantity: 8,
      categories: [],
      images: [],
    } as unknown as Product;

    const kit = generateLocalFallbackKit(sampleProduct, {
      product_id: 42,
      campaign_goal: 'FLASH_SALE',
      tone: 'HIGH_ENERGY',
      platforms: ['facebook', 'instagram', 'tiktok', 'whatsapp'],
      target_vehicle: 'Toyota Aqua NHP10',
      promo_code: 'CREW5',
      language: 'en',
    });

    expect(kit.creative_badge).toBe('SAVE 16%');
    expect(kit.utm_url).toContain('/shop/mk-kashiyama-brake-pads');
    expect(kit.utm_url).toContain('promo=CREW5');
    expect(kit.generated_copy.facebook.caption).toContain('Rs. 10,500');
    expect(kit.generated_copy.instagram.carousel_slides).toHaveLength(4);
    expect(kit.generated_copy.tiktok.script_beats).toHaveLength(4);
    expect(kit.generated_copy.whatsapp.message).toContain('Logivis Automotive');

    const fullFb = formatFullPlatformPost('facebook', kit.generated_copy, kit.utm_url);
    expect(fullFb).toContain('#LogivisAutomotive');
  });

  it('provides curated Sri Lankan hashtag packs and IST peak posting windows', () => {
    expect(SRI_LANKA_HASHTAG_PACKS.length).toBeGreaterThanOrEqual(5);
    expect(SRI_LANKA_PEAK_POSTING_TIMES).toHaveLength(4);
  });

  it('defines all 5 detailing video categories, 22 sub-services, and 20-25s Shorts/TikTok/Reels durations', () => {
    expect(DEFAULT_DETAILING_VIDEO_PRESETS.model).toBe('gemini-omni-1.2-flash');
    expect(DEFAULT_DETAILING_VIDEO_PRESETS.categories).toHaveLength(5);

    const totalServices = DEFAULT_DETAILING_VIDEO_PRESETS.categories.reduce(
      (sum, cat) => sum + cat.services.length,
      0
    );
    expect(totalServices).toBe(22);

    expect(DEFAULT_DETAILING_VIDEO_PRESETS.durations.every((d) => d >= 20 && d <= 25)).toBe(true);
    expect(DEFAULT_DETAILING_VIDEO_PRESETS.resolutions.map((r) => r.key)).toEqual(['720p', '1080p']);
  });
});
