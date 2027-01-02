import type { Category, Product } from '@/types/types';
import type { SelectedVehicle } from '@/context/VehicleContext';

export const LOGIVIS_BRAND = {
  name: 'Logivis Automotive',
  shortName: 'Logivis',
  domain: 'https://logivis.com',
  email: 'info@logivis.com',
  phoneDisplay: '077 3700 121',
  phoneHref: 'tel:+94773700121',
  whatsappNumber: '94773700121',
  serviceArea: 'Island-Wide, Sri Lanka',
  country: 'Sri Lanka',
  countryCode: 'LK',
  currencyCode: 'LKR',
  currencySymbol: 'Rs.',
  dispatchSummary: '1–2 Business Days Island-Wide Courier Across Sri Lanka',
  skuCount: 82,
  freeShippingThresholdLkr: 5000,
  tagline: '100% Genuine Vehicle Spare Parts, Lubricants & Auto Services in Sri Lanka',
  businessCategory: 'Automotive — Vehicle Spare Parts, Lubricants & Auto Services',
  description:
    'Logivis Automotive operates in the physical and online selling of genuine vehicle spare parts, lubricants, and car care essentials, alongside operating auto services and diagnostic support across Sri Lanka — backed by 100% genuine guarantees and 1–2 business day island-wide courier delivery.',
  socials: {
    facebook: 'https://www.facebook.com/LogivisAutomotive',
    instagram: 'https://www.instagram.com/LogivisAutomotive',
    youtube: 'https://www.youtube.com/@LogivisAutomotive',
    tiktok: 'https://www.tiktok.com/@LogivisAutomotive',
  },
  apps: {
    androidUrl:
      process.env.NEXT_PUBLIC_ANDROID_APP_URL ||
      'https://play.google.com/store/apps/details?id=com.logivis.customer',
    iosUrl:
      process.env.NEXT_PUBLIC_IOS_APP_URL ||
      'https://apps.apple.com/search?term=Logivis%20Automotive',
  },
} as const;

export interface ActiveCategoryPillar {
  id: string;
  name: string;
  slug: string;
  shortDesc: string;
  searchQuery: string;
  matchKeywords: string[];
  badgeLabel: string;
  quickTags: Array<{ label: string; query: string }>;
}

/**
 * Six active warehouse inventory pillars matching Logivis Automotive's
 * 82 curated courier-friendly fast-moving SKUs.
 */
export const ACTIVE_CATEGORY_PILLARS: ActiveCategoryPillar[] = [
  {
    id: 'filters',
    name: 'Filters',
    slug: 'filters',
    shortDesc: 'Cabin air, engine air & genuine OEM oil filters',
    searchQuery: 'filter',
    matchKeywords: ['filter', 'cabin', 'oil filter', 'air filter', 'intake'],
    badgeLabel: 'OEM Fitment',
    quickTags: [
      { label: 'Oil Filters', query: 'oil filter' },
      { label: 'Cabin Filters', query: 'cabin filter' },
      { label: 'Air Filters', query: 'air filter' },
    ],
  },
  {
    id: 'brake-pads-maintenance',
    name: 'Brake Pads & Maintenance',
    slug: 'brake-pads-maintenance',
    shortDesc: 'Ceramic disc pads, DOT 4 fluids & brake cleaners',
    searchQuery: 'brake',
    matchKeywords: ['brake', 'pad', 'shoe', 'rotor', 'caliper', 'kashiyama'],
    badgeLabel: 'Safety Critical',
    quickTags: [
      { label: 'Brake Pads', query: 'brake pad' },
      { label: 'DOT 4 Fluid', query: 'brake fluid' },
      { label: 'Cleaners', query: 'brake cleaner' },
    ],
  },
  {
    id: 'ignition-electrical',
    name: 'Ignition, Power & Tech',
    slug: 'ignition-electrical',
    shortDesc: 'Iridium plugs, jump starters, inflators & dash cams',
    searchQuery: 'spark plug',
    matchKeywords: ['spark', 'plug', 'ignition', 'iridium', 'electrical', 'battery', 'key', 'coil', 'jump', 'charger'],
    badgeLabel: 'Roadside Ready',
    quickTags: [
      { label: 'Iridium Plugs', query: 'spark plug' },
      { label: 'Jump Starters', query: 'jump starter' },
      { label: 'Tyre Inflators', query: 'inflator' },
    ],
  },
  {
    id: 'wipers-visibility',
    name: 'Wipers & Visibility',
    slug: 'wipers-visibility',
    shortDesc: 'Frameless hybrid blades, rain repellents & LED bulbs',
    searchQuery: 'wiper',
    matchKeywords: ['wiper', 'blade', 'refill', 'bulb', 'light', 'lamp', 'headlight', 'osram', 'philips', 'visibility'],
    badgeLabel: 'Monsoon Ready',
    quickTags: [
      { label: 'Hybrid Wipers', query: 'wiper' },
      { label: 'H4 / H11 LEDs', query: 'led' },
      { label: 'Glass Care', query: 'windscreen' },
    ],
  },
  {
    id: 'oils-cvt-coolants',
    name: 'Oils, CVT Fluids & Coolants',
    slug: 'oils-cvt-coolants',
    shortDesc: '0W-20, 5W-30 synthetics, HCF-2/CVTF & SLLC coolants',
    searchQuery: 'oil',
    matchKeywords: ['oil', 'fluid', 'cvt', 'hcf', 'coolant', 'lubricant', 'transmission', '0w-20', '5w-30', 'liqui moly'],
    badgeLabel: 'Direct Import',
    quickTags: [
      { label: 'CVT / HCF-2', query: 'cvt' },
      { label: '0W-20 / 5W-30', query: 'engine oil' },
      { label: 'Coolants', query: 'coolant' },
    ],
  },
  {
    id: 'car-care-detailing',
    name: 'Car Care & Detailing',
    slug: 'car-care-detailing',
    shortDesc: '9H ceramic coatings, snow foam, waxes & plush microfiber',
    searchQuery: 'car care',
    matchKeywords: ['care', 'detail', 'wax', 'polish', 'wash', 'shampoo', 'cleaner', 'ceramic', 'microfiber', 'dash', 'protectant', 'interior', 'exterior'],
    badgeLabel: 'Showroom Finish',
    quickTags: [
      { label: '9H Ceramic', query: 'ceramic' },
      { label: 'Wash & Wax', query: 'wax' },
      { label: 'Microfiber', query: 'microfiber' },
    ],
  },
];

export interface GenuinePartnerBrand {
  id: string;
  name: string;
  origin: string;
  query: string;
}

export const GENUINE_PARTNER_BRANDS: GenuinePartnerBrand[] = [
  { id: 'honda-genuine', name: 'Honda Genuine', origin: 'OEM Japan', query: 'Honda' },
  { id: 'toyota-genuine', name: 'Toyota Genuine', origin: 'OEM Japan', query: 'Toyota' },
  { id: 'suzuki-genuine', name: 'Suzuki Genuine', origin: 'OEM Japan', query: 'Suzuki' },
  { id: 'liqui-moly', name: 'Liqui Moly', origin: 'Germany', query: 'Liqui Moly' },
  { id: 'sonax', name: 'Sonax', origin: 'Germany', query: 'Sonax' },
  { id: 'soft99', name: 'Soft99', origin: 'Japan', query: 'Soft99' },
  { id: 'osram', name: 'OSRAM', origin: 'Germany', query: 'OSRAM' },
  { id: 'philips', name: 'Philips', origin: 'Lighting', query: 'Philips' },
  { id: 'mk-kashiyama', name: 'MK Kashiyama', origin: 'Japan', query: 'MK Kashiyama' },
];

/**
 * Fallback fleet catalog prioritized for Sri Lankan motorists (Toyota, Honda, Nissan, Suzuki)
 * so the 3-step Vehicle Fitment Finder works instantaneously even before/without API hydration.
 */
export const SRI_LANKA_FLEET_FALLBACK: Record<string, Record<string, string[]>> = {
  Toyota: {
    Aqua: ['NHP10 (2011–2021)', 'MXPK11 (2021+)'],
    Prius: ['ZVW30 (2009–2015)', 'ZVW50 / ZVW51 (2016–2022)'],
    Axio: ['NZE161 / NKE165 Hybrid (2012–2020)', 'NZE141 (2006–2012)'],
    Premio: ['NZT260 (2007–2021)', 'ZRT260 (2007–2021)'],
    Allion: ['NZT260 (2007–2021)', 'ZRT260 (2007–2021)'],
    Vitz: ['KSP130 (2010–2020)', 'NSP130 (2010–2020)'],
    Raize: ['A200A / A210A (2019+)'],
    'C-HR': ['NGX50 1.2T (2016–2023)', 'ZYX10 Hybrid (2016–2023)'],
  },
  Honda: {
    Vezel: ['RU3 Hybrid (2013–2021)', 'RU1 Petrol (2013–2021)', 'RV5 e:HEV (2021+)'],
    Fit: ['GP5 Hybrid (2013–2020)', 'GP1 Hybrid (2010–2013)', 'GK3 Petrol (2013–2020)'],
    Civic: ['FC1 1.0T / 1.5T (2016–2021)', 'FD1 / FD4 (2006–2011)'],
    Grace: ['GM4 Hybrid (2014–2020)'],
    Insight: ['ZE2 (2009–2014)'],
  },
  Nissan: {
    Leaf: ['ZE0 / AZE0 (2010–2017)', 'ZE1 (2018+)'],
    'X-Trail': ['T32 / NT32 Hybrid (2013–2021)'],
    Dayz: ['B21W (2013–2019)', 'B43W (2019+)'],
    March: ['K13 (2010–2020)'],
  },
  Suzuki: {
    'Wagon R': ['MH34S / MH44S Stingray (2012–2017)', 'MH55S Hybrid (2017+)'],
    Alto: ['HA36S Japan (2014–2021)', 'Alto 800 India (2012+)'],
    Swift: ['ZC72S / ZC83S (2011–2023)', 'ZC53S Hybrid (2017–2023)'],
    Spacia: ['MK42S / MK53S (2015+)'],
    Hustler: ['MR31S / MR41S (2014–2019)', 'MR52S (2020+)'],
  },
};

/**
 * Maps an API category list onto the 6 active Logivis inventory pillars.
 * Returns matching backend Category IDs/slugs where available so filters hit live data.
 */
export function resolveCategoryForPillar(
  pillar: ActiveCategoryPillar,
  apiCategories: Category[]
): Category | undefined {
  if (!Array.isArray(apiCategories) || apiCategories.length === 0) return undefined;
  const exact = apiCategories.find(
    (c) =>
      (c.slug || '').trim().toLowerCase() === pillar.slug ||
      (c.name || '').trim().toLowerCase() === pillar.name.toLowerCase()
  );
  if (exact) return exact;

  return apiCategories.find((c) => {
    const haystack = `${c.name || ''} ${c.slug || ''} ${c.description || ''}`.toLowerCase();
    return pillar.matchKeywords.some((kw) => haystack.includes(kw));
  });
}

export interface ProductFitmentResult {
  status: 'fits' | 'confirm';
  vehicleShortLabel: string;
  badgeText: string;
}

/**
 * Evaluates whether a product matches the customer's persisted vehicle selection.
 * Uses compatible_vehicles_detail, brand/model metadata, specifications, and title/SKU text.
 */
export function evaluateProductFitment(
  product: Product,
  selectedVehicle: SelectedVehicle | null
): ProductFitmentResult | null {
  if (!selectedVehicle || !selectedVehicle.brand) return null;

  const cleanModel = (selectedVehicle.model || '').split('(')[0].trim();
  const cleanChassis = (selectedVehicle.chassisCode || selectedVehicle.engine || '')
    .split('(')[0]
    .trim();
  const vehicleShortLabel = [
    selectedVehicle.brand,
    cleanModel,
    cleanChassis && cleanChassis.length <= 16 ? cleanChassis : '',
  ]
    .filter(Boolean)
    .join(' ')
    .trim();

  const brandLower = selectedVehicle.brand.toLowerCase();
  const modelLower = cleanModel.toLowerCase();
  const chassisTokens = cleanChassis
    .toLowerCase()
    .split(/[\s/,|-]+/)
    .filter((t) => t.length >= 2 && !['hybrid', 'petrol', 'diesel', 'all', 'engine'].includes(t));

  // 1. Check universal Car Care & Detailing items first (always fit every vehicle)
  const categorySlugs = (product.categories || []).map((c) => (c.slug || '').trim().toLowerCase());
  const categoryText = (product.categories || [])
    .map((c) => `${c.name} ${c.slug}`)
    .join(' ')
    .toLowerCase();
  const titleText = `${product.title || ''} ${product.brand_name || ''} ${product.model_name || ''} ${product.full_model_name || ''} ${product.short_description || ''}`.toLowerCase();
  const titleLower = (product.title || '').toLowerCase();

  const isExplicitModelPart =
    /\b(door visor|fog lamp|fog light|reflector|wiper|brake pad|oil filter|air filter|cabin filter|fuel filter|spark plug|ignition coil|cvt|atf|coolant|0w-?20|5w-?30|5w-?40|10w-?30|10w-?40|20w-?50|engine oil|motor oil)\b/.test(
      titleLower
    );

  const universalCareSlugs = [
    'car-care',
    'car-care-detailing',
    'ceramic-coatings',
    'interior-care-polish',
    'microfiber-towels',
    'wash-wax-wheel-care',
    'air-fresheners',
    'glass-headlight-care',
    'brake-cleaners',
    'jump-starters-power',
    'in-car-tech',
    'mats-steering-covers',
  ];

  const isCarCareCategory =
    categorySlugs.some(
      (slug) =>
        universalCareSlugs.includes(slug) ||
        slug.includes('car-care') ||
        slug.includes('detailing')
    ) ||
    categoryText.includes('car care') ||
    categoryText.includes('detailing');

  const isUniversalCare =
    !isExplicitModelPart &&
    (isCarCareCategory ||
      [
        'car care',
        'detailing',
        'detailer',
        'wax',
        'shampoo',
        'snow foam',
        'polish',
        'interior cleaner',
        'microfiber',
        'tyre shine',
        'tire shine',
        'tyre cleaner',
        'wheel cleaner',
        'glass cleaner',
        'windscreen cleaner',
        'rain repellent',
        'headlight restorer',
        'air freshener',
        'ceramic',
        'clay bar',
        'fallout remover',
        'leather care',
        'degreaser',
        'protectant',
        'sealant',
        'dashboard',
        'dash',
        'wash mitt',
        'scratch remover',
        'tar remover',
        'water spot',
        'universal',
      ].some((kw) => categoryText.includes(kw) || titleText.includes(kw)));

  if (isUniversalCare) {
    return {
      status: 'fits',
      vehicleShortLabel,
      badgeText: `✓ Universal — Fits Your ${vehicleShortLabel}`,
    };
  }

  // 2. Check structured compatible_vehicles_detail array
  if (Array.isArray(product.compatible_vehicles_detail) && product.compatible_vehicles_detail.length > 0) {
    const matched = product.compatible_vehicles_detail.some((v) => {
      const make = (v.grandparent_name || '').toLowerCase();
      const model = (v.parent_name || '').toLowerCase();
      const variant = (v.name || '').toLowerCase();
      const combined = `${make} ${model} ${variant}`;

      const brandOk = !brandLower || combined.includes(brandLower);
      const modelOk = !modelLower || combined.includes(modelLower);
      const chassisOk =
        chassisTokens.length === 0 ||
        chassisTokens.some((tok) => combined.includes(tok));

      return brandOk && modelOk && (chassisOk || !variant);
    });

    if (matched) {
      return {
        status: 'fits',
        vehicleShortLabel,
        badgeText: `✓ Fits Your ${vehicleShortLabel}`,
      };
    }
  }

  // 3. Fallback text match against product title, model_name, and specs
  const specsText = (product.specifications || [])
    .map((s) => `${s.name} ${s.value}`)
    .join(' ')
    .toLowerCase();
  const fullText = `${titleText} ${specsText}`;

  const mentionsChassis =
    chassisTokens.length > 0 && chassisTokens.some((tok) => fullText.includes(tok));
  const mentionsModel = Boolean(modelLower) && fullText.includes(modelLower);
  const mentionsBrand = Boolean(brandLower) && fullText.includes(brandLower);

  if (mentionsChassis || (mentionsBrand && mentionsModel)) {
    return {
      status: 'fits',
      vehicleShortLabel,
      badgeText: `✓ Fits Your ${vehicleShortLabel}`,
    };
  }

  return {
    status: 'confirm',
    vehicleShortLabel,
    badgeText: `✕ Confirm fitment for ${vehicleShortLabel}`,
  };
}

/**
 * Builds a pre-filled WhatsApp Fitment Concierge URL passing product SKU, title, and vehicle context.
 */
export function buildWhatsAppFitmentUrl(
  product?: Pick<Product, 'title' | 'sku' | 'slug'> | null,
  selectedVehicle?: SelectedVehicle | null
): string {
  const parts: string[] = [
    'Hi Logivis Automotive, I would like to confirm part fitment.',
  ];

  if (product) {
    parts.push(`Product: ${product.title}`);
    if (product.sku) {
      parts.push(`Part # / SKU: ${product.sku}`);
    }
    if (product.slug) {
      parts.push(`Link: ${LOGIVIS_BRAND.domain}/shop/${product.slug}`);
    }
  }

  if (selectedVehicle?.brand) {
    const vehicleStr = [
      selectedVehicle.brand,
      selectedVehicle.model,
      selectedVehicle.chassisCode || selectedVehicle.engine,
    ]
      .filter(Boolean)
      .join(' ');
    parts.push(`My Vehicle: ${vehicleStr}`);
  } else {
    parts.push('My Vehicle / Chassis Code: ');
  }

  return `https://wa.me/${LOGIVIS_BRAND.whatsappNumber}?text=${encodeURIComponent(parts.join('\n'))}`;
}

/**
 * Normalizes blog author attribution so placeholder staff names become "Logivis Technical Team".
 */
export function resolveEditorialAuthor(firstName?: string | null, lastName?: string | null): string {
  const raw = [firstName, lastName].filter(Boolean).join(' ').trim();
  const normalized = raw.toLowerCase();
  if (
    !raw ||
    normalized === 'staff name' ||
    normalized === 'staff' ||
    normalized === 'admin' ||
    normalized === 'logivis' ||
    normalized.includes('starbound')
  ) {
    return 'Logivis Technical Team';
  }
  return raw;
}

/**
 * Strips known residual placeholder/dummy strings (e.g. "hfghfgh") from editorial HTML content.
 */
export function sanitizeEditorialHtml(html?: string | null): string {
  if (!html) return '';
  return html
    .replace(/<p[^>]*>\s*(?:hfghfgh|asdfasdf|test\s*text|lorem ipsum[^<]*)\s*<\/p>/gi, '')
    .replace(/\bhfghfgh\b/gi, '')
    .replace(/\bStarbound\b/gi, LOGIVIS_BRAND.name)
    .trim();
}
