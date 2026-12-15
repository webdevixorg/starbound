import {
  ACTIVE_CATEGORY_PILLARS,
  GENUINE_PARTNER_BRANDS,
  LOGIVIS_BRAND,
  buildWhatsAppFitmentUrl,
  evaluateProductFitment,
  resolveEditorialAuthor,
  sanitizeEditorialHtml,
} from '@/config/brand';
import { formatCurrency } from '@/helpers/common';
import type { Product } from '@/types/types';

describe('Logivis Automotive Brand, Currency & Fitment Helpers', () => {
  it('enforces Sri Lankan LKR currency formatting by default', () => {
    expect(formatCurrency(0)).toBe('Rs. 0');
    expect(formatCurrency(5000)).toBe('Rs. 5,000');
    expect(formatCurrency('12,500.5')).toBe('Rs. 12,500.5');
  });

  it('defines 6 active inventory pillars and 9 genuine partner brands', () => {
    expect(ACTIVE_CATEGORY_PILLARS).toHaveLength(6);
    expect(GENUINE_PARTNER_BRANDS).toHaveLength(9);
    expect(LOGIVIS_BRAND.phoneDisplay).toBe('077 3700 121');
    expect(LOGIVIS_BRAND.email).toBe('info@logivis.com');
  });

  it('evaluates vehicle fitment accurately against structured compatible_vehicles_detail', () => {
    const product = {
      id: 1,
      title: 'Honda Genuine Engine Air Filter 17220-5R0-008',
      slug: 'honda-air-filter',
      sku: '17220-5R0-008',
      price: 4500,
      stock_quantity: 10,
      categories: [],
      images: [],
      compatible_vehicles_detail: [
        {
          id: 101,
          name: 'RU3 Hybrid (2013-2021)',
          slug: 'ru3',
          type: 'variant',
          parent_name: 'Vezel',
          grandparent_name: 'Honda',
        },
      ],
    } as unknown as Product;

    const match = evaluateProductFitment(product, {
      brand: 'Honda',
      model: 'Vezel',
      chassisCode: 'RU3',
    });
    expect(match?.status).toBe('fits');
    expect(match?.badgeText).toContain('✓ Fits Your Honda Vezel RU3');

    const mismatch = evaluateProductFitment(product, {
      brand: 'Suzuki',
      model: 'Wagon R',
      chassisCode: 'MH34S',
    });
    expect(mismatch?.status).toBe('confirm');
    expect(mismatch?.badgeText).toContain('✕ Confirm fitment for Suzuki Wagon R MH34S');
  });

  it('builds a pre-filled WhatsApp Fitment Concierge URL with SKU and vehicle context', () => {
    const url = buildWhatsAppFitmentUrl(
      { title: 'NGK Laser Iridium Spark Plug', sku: 'DILZKR7B11GS', slug: 'ngk-iridium' },
      { brand: 'Honda', model: 'Vezel', chassisCode: 'RU3' }
    );
    expect(url.startsWith('https://wa.me/94773700121?text=')).toBe(true);
    expect(decodeURIComponent(url)).toContain('DILZKR7B11GS');
    expect(decodeURIComponent(url)).toContain('Honda Vezel RU3');
  });

  it('normalizes generic editorial authors to Logivis Technical Team and scrubs dummy copy', () => {
    expect(resolveEditorialAuthor('Staff', 'Name')).toBe('Logivis Technical Team');
    expect(resolveEditorialAuthor('', '')).toBe('Logivis Technical Team');
    expect(resolveEditorialAuthor('Kasun', 'Perera')).toBe('Kasun Perera');

    const cleaned = sanitizeEditorialHtml('<p>hfghfgh</p><p>Replace Starbound blades safely.</p>');
    expect(cleaned).not.toContain('hfghfgh');
    expect(cleaned).toContain('Logivis Automotive');
  });
});
