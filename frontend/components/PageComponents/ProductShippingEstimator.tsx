'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useCart } from '@/context/CartContext';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import {
  FREE_SHIPPING_THRESHOLD_LKR,
  SHIPPING_METHODS,
  SHIPPING_ZONES,
  ShippingMethodId,
  ShippingZoneId,
  STANDARD_COURIER_WEIGHT_CAP_KG,
  calculateShippingStrategy,
  getQuantityForFreeShipping,
  loadSavedShippingPreference,
  saveShippingPreference,
} from '@/utils/shipping';

interface ProductShippingEstimatorProps {
  productId: number;
  unitPrice: number;
  quantity: number;
  onSelectQuantity?: (nextQty: number) => void;
}

const ProductShippingEstimator: React.FC<ProductShippingEstimatorProps> = ({
  productId,
  unitPrice,
  quantity,
  onSelectQuantity,
}) => {
  const { state: cartState } = useCart();
  const { convertPrice } = useSiteSettings();

  const [zoneId, setZoneId] = useState<ShippingZoneId>('kandy-central');
  const [methodId, setMethodId] = useState<ShippingMethodId>('standard');
  const [includeCart, setIncludeCart] = useState<boolean>(true);
  const [showStrategyDetails, setShowStrategyDetails] = useState<boolean>(false);

  useEffect(() => {
    const saved = loadSavedShippingPreference();
    setZoneId(saved.zoneId);
    setMethodId(saved.methodId);
  }, []);

  const handleZoneChange = (nextZone: ShippingZoneId) => {
    setZoneId(nextZone);
    saveShippingPreference(nextZone, methodId);
  };

  const handleMethodChange = (nextMethod: ShippingMethodId) => {
    setMethodId(nextMethod);
    saveShippingPreference(zoneId, nextMethod);
  };

  // Cart subtotal excluding current product if already in cart, or total existing cart
  const existingOtherCartSubtotal = useMemo(() => {
    return cartState.items.reduce((sum, item) => {
      if (item.id === productId) return sum;
      return sum + (Number(item.price) || 0) * (Number(item.quantity) || 0);
    }, 0);
  }, [cartState.items, productId]);

  const itemSubtotal = (Number(unitPrice) || 0) * Math.max(1, quantity);
  const effectiveSubtotal = includeCart
    ? itemSubtotal + existingOtherCartSubtotal
    : itemSubtotal;

  const calculation = useMemo(
    () => calculateShippingStrategy(effectiveSubtotal, zoneId, methodId),
    [effectiveSubtotal, zoneId, methodId]
  );

  const suggestedFreeShippingQty = useMemo(() => {
    const otherTotal = includeCart ? existingOtherCartSubtotal : 0;
    return getQuantityForFreeShipping(unitPrice, otherTotal);
  }, [unitPrice, includeCart, existingOtherCartSubtotal]);

  const canSuggestQtyBump =
    !calculation.qualifiesForFreeStandardShipping &&
    suggestedFreeShippingQty !== null &&
    suggestedFreeShippingQty > quantity &&
    suggestedFreeShippingQty <= 10 &&
    typeof onSelectQuantity === 'function';

  return (
    <section
      aria-label="Shipping calculator and free shipping strategy"
      className="mt-5 rounded-2xl border border-gray-200 bg-gradient-to-br from-orange-50/50 via-white to-gray-50 p-4 sm:p-5 shadow-sm"
    >
      {/* Free Shipping > Rs. 5,000 Progress Banner */}
      <div className="flex flex-col gap-2.5 pb-4 border-b border-gray-200/80">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-white ${
                calculation.qualifiesForFreeStandardShipping
                  ? 'bg-emerald-600'
                  : 'bg-[#e05c0b]'
              }`}
              aria-hidden="true"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </span>
            <div>
              <h3 className="text-sm font-bold text-gray-900">
                {calculation.qualifiesForFreeStandardShipping
                  ? 'Free Shipping Unlocked!'
                  : `Free Shipping on Orders Over ${convertPrice(FREE_SHIPPING_THRESHOLD_LKR).formatted}`}
              </h3>
              <p className="text-xs text-gray-600">
                {calculation.qualifiesForFreeStandardShipping
                  ? `Order value (${convertPrice(effectiveSubtotal).formatted}) qualifies for FREE island-wide standard courier.`
                  : `Add ${convertPrice(calculation.amountRemainingForFreeShippingLkr).formatted} more to unlock FREE standard shipping.`}
              </p>
            </div>
          </div>

          {existingOtherCartSubtotal > 0 && (
            <div className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setIncludeCart(true)}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  includeCart
                    ? 'bg-[#e05c0b] text-white'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                + Cart ({convertPrice(existingOtherCartSubtotal).formatted})
              </button>
              <button
                type="button"
                onClick={() => setIncludeCart(false)}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  !includeCart
                    ? 'bg-[#e05c0b] text-white'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Item Only
              </button>
            </div>
          )}
        </div>

        {/* Progress Bar */}
        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-gray-200"
          role="progressbar"
          aria-label="Progress toward Rs. 5,000 free shipping threshold"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={calculation.progressPercent}
        >
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              calculation.qualifiesForFreeStandardShipping
                ? 'bg-emerald-500'
                : 'bg-[#e05c0b]'
            }`}
            style={{ width: `${calculation.progressPercent}%` }}
          />
        </div>

        {canSuggestQtyBump && (
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-xs text-gray-600">
              Tip: Order{' '}
              <strong className="text-gray-900">{suggestedFreeShippingQty} units</strong>{' '}
              to unlock free delivery immediately.
            </span>
            <button
              type="button"
              onClick={() => onSelectQuantity?.(suggestedFreeShippingQty!)}
              className="shrink-0 rounded-full border border-[#e05c0b] bg-orange-50 px-3 py-1 text-xs font-bold text-[#e05c0b] hover:bg-[#e05c0b] hover:text-white transition-colors"
            >
              Set Qty to {suggestedFreeShippingQty}
            </button>
          </div>
        )}
      </div>

      {/* Shipping Strategy & Rate Calculator */}
      <div className="pt-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-gray-800">
            Calculate Shipping (Dispatched from Kandy)
          </span>
          <button
            type="button"
            onClick={() => setShowStrategyDetails((prev) => !prev)}
            className="text-xs font-semibold text-[#e05c0b] hover:underline"
            aria-expanded={showStrategyDetails}
          >
            {showStrategyDetails ? 'Hide Strategy' : 'View Shipping Strategy'}
          </button>
        </div>

        {/* Delivery Zone Dropdown */}
        <div>
          <label
            htmlFor="product-shipping-zone"
            className="block text-xs font-medium text-gray-700 mb-1"
          >
            Delivery Zone
          </label>
          <select
            id="product-shipping-zone"
            value={zoneId}
            onChange={(e) => handleZoneChange(e.target.value as ShippingZoneId)}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-[#e05c0b] focus:outline-none focus:ring-2 focus:ring-[#e05c0b]/20"
          >
            {SHIPPING_ZONES.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.label} — {zone.districtsHint}
              </option>
            ))}
          </select>
        </div>

        {/* Shipping Method Strategy Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Shipping method">
          {SHIPPING_METHODS.map((method) => {
            const preview = calculateShippingStrategy(effectiveSubtotal, zoneId, method.id);
            const selected = methodId === method.id;
            return (
              <button
                key={method.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => handleMethodChange(method.id)}
                className={`flex flex-col items-start justify-between rounded-xl border p-2.5 text-left transition-all ${
                  selected
                    ? 'border-[#e05c0b] bg-orange-50/70 ring-1 ring-[#e05c0b]'
                    : 'border-gray-200 bg-white hover:border-gray-300'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span className="text-xs font-bold text-gray-900">{method.label}</span>
                  <span
                    className={`text-xs font-extrabold ${
                      preview.isFreeShipping ? 'text-emerald-600' : 'text-gray-900'
                    }`}
                  >
                    {preview.isFreeShipping
                      ? 'FREE'
                      : convertPrice(preview.shippingCostLkr).formatted}
                  </span>
                </div>
                <span className="mt-1 text-[11px] leading-snug text-gray-500">
                  {method.courierHint}
                </span>
              </button>
            );
          })}
        </div>

        {/* Live Calculation Summary Box */}
        <div className="rounded-xl border border-gray-200 bg-white p-3 space-y-1.5 text-xs">
          <div className="flex items-center justify-between text-gray-600">
            <span>
              Subtotal ({quantity} {quantity === 1 ? 'item' : 'items'}
              {includeCart && existingOtherCartSubtotal > 0 ? ' + Cart' : ''})
            </span>
            <span className="font-semibold text-gray-900">
              {convertPrice(calculation.subtotalLkr).formatted}
            </span>
          </div>
          <div className="flex items-center justify-between text-gray-600">
            <span>{calculation.strategyLabel}</span>
            <span
              className={`font-bold ${
                calculation.isFreeShipping ? 'text-emerald-600' : 'text-gray-900'
              }`}
            >
              {calculation.isFreeShipping
                ? 'FREE (Rs. 0)'
                : convertPrice(calculation.shippingCostLkr).formatted}
            </span>
          </div>
          <div className="flex items-center justify-between border-t border-gray-100 pt-1.5 text-sm font-bold text-gray-900">
            <span>Estimated Total</span>
            <span className="text-[#e05c0b]">
              {convertPrice(calculation.estimatedTotalLkr).formatted}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1 pt-1 text-[11px] text-gray-500">
            <span>ETA: {calculation.etaLabel}</span>
            <span>Standard parcel cap: &lt; {STANDARD_COURIER_WEIGHT_CAP_KG.toFixed(2)} kg</span>
          </div>
        </div>

        {/* Expandable Shipping Strategy Breakdown */}
        {showStrategyDetails && (
          <div className="rounded-xl border border-orange-200 bg-orange-50/50 p-3 text-xs text-gray-700 space-y-1.5">
            <p className="font-bold text-gray-900">Logivis Shipping Strategy (Kandy Dispatch Hub)</p>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <strong>Orders over {convertPrice(FREE_SHIPPING_THRESHOLD_LKR).formatted}:</strong>{' '}
                <strong>FREE</strong> Standard Courier &amp; Cash-on-Delivery island-wide via Pronto,
                Prompt, Fardar, or Domex.
              </li>
              <li>
                <strong>Orders up to {convertPrice(FREE_SHIPPING_THRESHOLD_LKR).formatted}:</strong>{' '}
                Flat zone rate ({convertPrice(250).formatted} Kandy/Central,{' '}
                {convertPrice(350).formatted} Colombo/Western, {convertPrice(450).formatted}{' '}
                island-wide).
              </li>
              <li>
                <strong>Courier Cap &amp; Cut-Off:</strong> Orders placed before 2:00 PM dispatch
                the same business day from Kandy (standard parcel limit under 2.00 kg).
              </li>
            </ul>
          </div>
        )}
      </div>
    </section>
  );
};

export default ProductShippingEstimator;
