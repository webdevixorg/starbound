export type ShippingZoneId = 'kandy-central' | 'western-metro' | 'island-wide';
export type ShippingMethodId = 'standard' | 'cod' | 'express';

export interface ShippingZone {
  id: ShippingZoneId;
  label: string;
  districtsHint: string;
  baseRateLkr: number;
  standardEta: string;
  expressEta: string;
}

export interface ShippingMethod {
  id: ShippingMethodId;
  label: string;
  courierHint: string;
  description: string;
}

export interface ShippingCalculationResult {
  thresholdLkr: number;
  subtotalLkr: number;
  qualifiesForFreeStandardShipping: boolean;
  amountRemainingForFreeShippingLkr: number;
  progressPercent: number;
  shippingCostLkr: number;
  isFreeShipping: boolean;
  estimatedTotalLkr: number;
  etaLabel: string;
  strategyLabel: string;
  zone: ShippingZone;
  method: ShippingMethod;
}

export const FREE_SHIPPING_THRESHOLD_LKR = 5000;
export const STANDARD_COURIER_WEIGHT_CAP_KG = 2.0;
export const SHIPPING_PREFERENCE_STORAGE_KEY = 'logivis_shipping_preference';

export const SHIPPING_ZONES: ShippingZone[] = [
  {
    id: 'kandy-central',
    label: 'Kandy & Central Province',
    districtsHint: 'Kandy, Peradeniya, Katugastota, Matale, Nuwara Eliya',
    baseRateLkr: 250,
    standardEta: 'Next business day (24h from Kandy)',
    expressEta: 'Same-day / Next morning priority',
  },
  {
    id: 'western-metro',
    label: 'Colombo & Western Province',
    districtsHint: 'Colombo, Gampaha, Kalutara',
    baseRateLkr: 350,
    standardEta: '1–2 business days',
    expressEta: 'Next business day priority',
  },
  {
    id: 'island-wide',
    label: 'All Other Island-Wide Districts',
    districtsHint: 'Galle, Kurunegala, Kandy outer, Anuradhapura, Jaffna & more',
    baseRateLkr: 450,
    standardEta: '2–3 business days',
    expressEta: '1–2 business days priority',
  },
];

export const SHIPPING_METHODS: ShippingMethod[] = [
  {
    id: 'standard',
    label: 'Standard Courier',
    courierHint: 'Pronto / Prompt / Fardar / Domex',
    description: 'FREE on orders over Rs. 5,000',
  },
  {
    id: 'cod',
    label: 'Cash on Delivery',
    courierHint: 'Pay by cash on doorstep delivery',
    description: 'FREE over Rs. 5,000 (+Rs. 100 handling under Rs. 5,000)',
  },
  {
    id: 'express',
    label: 'Priority Express',
    courierHint: 'Fast-track dispatch before 2:00 PM',
    description: 'Rs. 350 flat when order is over Rs. 5,000',
  },
];

export function getShippingZone(zoneId: ShippingZoneId): ShippingZone {
  return SHIPPING_ZONES.find((z) => z.id === zoneId) || SHIPPING_ZONES[0];
}

export function getShippingMethod(methodId: ShippingMethodId): ShippingMethod {
  return SHIPPING_METHODS.find((m) => m.id === methodId) || SHIPPING_METHODS[0];
}

export function inferZoneFromCity(city: string | null | undefined): ShippingZoneId {
  const normalized = (city || '').trim().toLowerCase();
  if (!normalized) return 'western-metro';
  if (
    ['kandy', 'peradeniya', 'katugastota', 'gampola', 'matale', 'nuwara eliya', 'hatton', 'nawalapitiya'].some((k) =>
      normalized.includes(k)
    )
  ) {
    return 'kandy-central';
  }
  if (
    ['colombo', 'dehiwala', 'maharagama', 'nugegoda', 'kotte', 'negombo', 'gampaha', 'kalutara', 'panadura', 'moratuwa'].some(
      (k) => normalized.includes(k)
    )
  ) {
    return 'western-metro';
  }
  return 'island-wide';
}

export function calculateShippingStrategy(
  rawSubtotalLkr: number,
  zoneId: ShippingZoneId = 'kandy-central',
  methodId: ShippingMethodId = 'standard'
): ShippingCalculationResult {
  const subtotalLkr = Math.max(0, Number(rawSubtotalLkr) || 0);
  const zone = getShippingZone(zoneId);
  const method = getShippingMethod(methodId);

  const qualifiesForFreeStandardShipping = subtotalLkr > FREE_SHIPPING_THRESHOLD_LKR;
  const amountRemainingForFreeShippingLkr = qualifiesForFreeStandardShipping
    ? 0
    : subtotalLkr === FREE_SHIPPING_THRESHOLD_LKR
      ? 1
      : Math.max(0, FREE_SHIPPING_THRESHOLD_LKR - subtotalLkr);

  const progressPercent = qualifiesForFreeStandardShipping
    ? 100
    : Math.min(99, Math.round((subtotalLkr / FREE_SHIPPING_THRESHOLD_LKR) * 100));

  let shippingCostLkr = 0;
  let strategyLabel = '';
  let etaLabel = zone.standardEta;

  if (method.id === 'standard') {
    shippingCostLkr = qualifiesForFreeStandardShipping ? 0 : zone.baseRateLkr;
    strategyLabel = qualifiesForFreeStandardShipping
      ? 'Free Island-Wide Shipping unlocked (order over Rs. 5,000)'
      : `Standard ${zone.label} courier rate`;
  } else if (method.id === 'cod') {
    shippingCostLkr = qualifiesForFreeStandardShipping ? 0 : zone.baseRateLkr + 100;
    strategyLabel = qualifiesForFreeStandardShipping
      ? 'Free COD Shipping unlocked (order over Rs. 5,000)'
      : `Standard zone rate + Rs. 100 COD handling`;
  } else {
    const expressSurcharge = 350;
    shippingCostLkr = qualifiesForFreeStandardShipping
      ? expressSurcharge
      : zone.baseRateLkr + expressSurcharge;
    etaLabel = zone.expressEta;
    strategyLabel = qualifiesForFreeStandardShipping
      ? 'Priority Express (Free standard shipping credit applied)'
      : `Standard zone rate + Rs. 350 priority express`;
  }

  return {
    thresholdLkr: FREE_SHIPPING_THRESHOLD_LKR,
    subtotalLkr,
    qualifiesForFreeStandardShipping,
    amountRemainingForFreeShippingLkr,
    progressPercent,
    shippingCostLkr,
    isFreeShipping: shippingCostLkr === 0,
    estimatedTotalLkr: subtotalLkr + shippingCostLkr,
    etaLabel,
    strategyLabel,
    zone,
    method,
  };
}

export function getQuantityForFreeShipping(unitPriceLkr: number, existingCartSubtotalLkr: number = 0): number | null {
  const unit = Number(unitPriceLkr) || 0;
  if (unit <= 0) return null;
  const neededFromProduct = Math.max(0, FREE_SHIPPING_THRESHOLD_LKR - Math.max(0, existingCartSubtotalLkr));
  if (neededFromProduct === 0 && existingCartSubtotalLkr > FREE_SHIPPING_THRESHOLD_LKR) {
    return 1;
  }
  return Math.floor(neededFromProduct / unit) + 1;
}

export function loadSavedShippingPreference(): { zoneId: ShippingZoneId; methodId: ShippingMethodId } {
  const fallback = { zoneId: 'kandy-central' as ShippingZoneId, methodId: 'standard' as ShippingMethodId };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(SHIPPING_PREFERENCE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const validZone = SHIPPING_ZONES.some((z) => z.id === parsed?.zoneId)
      ? (parsed.zoneId as ShippingZoneId)
      : fallback.zoneId;
    const validMethod = SHIPPING_METHODS.some((m) => m.id === parsed?.methodId)
      ? (parsed.methodId as ShippingMethodId)
      : fallback.methodId;
    return { zoneId: validZone, methodId: validMethod };
  } catch {
    return fallback;
  }
}

export function saveShippingPreference(zoneId: ShippingZoneId, methodId: ShippingMethodId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SHIPPING_PREFERENCE_STORAGE_KEY,
      JSON.stringify({ zoneId, methodId })
    );
  } catch {
    // Ignore storage quota / private mode failures
  }
}
