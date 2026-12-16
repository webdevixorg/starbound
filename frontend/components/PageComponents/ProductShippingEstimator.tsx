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

  const [zoneId, setZoneId] = useState<ShippingZoneId>('island-wide');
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
      className="mt-4 mb-4 rounded-xl border border-[#DCE4EE] bg-[#F4F7FB]/85 p-3.5 space-y-2.5"
    >
      {/* Compact Free Shipping (> Rs. 5,000) Progress */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0B1320]">
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                calculation.qualifiesForFreeStandardShipping
                  ? 'bg-[#5CAA2E]'
                  : 'bg-[#ff003eeb]'
              }`}
              aria-hidden="true"
            />
            {calculation.qualifiesForFreeStandardShipping ? (
              <span className="text-[#2E6B12]">
                Free Island-Wide Shipping Unlocked (over {convertPrice(FREE_SHIPPING_THRESHOLD_LKR).formatted})
              </span>
            ) : (
              <span>
                Add{' '}
                <strong className="text-[#C2002F]">
                  {convertPrice(calculation.amountRemainingForFreeShippingLkr).formatted}
                </strong>{' '}
                for FREE island-wide shipping (&gt; {convertPrice(FREE_SHIPPING_THRESHOLD_LKR).formatted})
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {canSuggestQtyBump && (
              <button
                type="button"
                onClick={() => onSelectQuantity?.(suggestedFreeShippingQty!)}
                className="rounded-full border border-[#ff003eeb] bg-[#FFF0F3] px-2.5 py-0.5 text-[11px] font-bold text-[#C2002F] hover:bg-[#ff003eeb] hover:text-white transition-colors"
              >
                Qty {suggestedFreeShippingQty} = Free
              </button>
            )}
            {existingOtherCartSubtotal > 0 && (
              <div className="inline-flex rounded-md border border-[#DCE3EC] bg-white p-0.5 text-[10px] font-semibold">
                <button
                  type="button"
                  onClick={() => setIncludeCart(true)}
                  className={`px-1.5 py-0.5 rounded transition-colors ${
                    includeCart
                      ? 'bg-[#ff003eeb] text-white'
                      : 'text-[#475569] hover:text-[#0B1320]'
                  }`}
                >
                  +Cart
                </button>
                <button
                  type="button"
                  onClick={() => setIncludeCart(false)}
                  className={`px-1.5 py-0.5 rounded transition-colors ${
                    !includeCart
                      ? 'bg-[#ff003eeb] text-white'
                      : 'text-[#475569] hover:text-[#0B1320]'
                  }`}
                >
                  Item
                </button>
              </div>
            )}
          </div>
        </div>

        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-[#DCE3EC]"
          role="progressbar"
          aria-label="Progress toward Rs. 5,000 free shipping threshold"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={calculation.progressPercent}
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              calculation.qualifiesForFreeStandardShipping
                ? 'bg-[#5CAA2E]'
                : 'bg-[#ff003eeb]'
            }`}
            style={{ width: `${calculation.progressPercent}%` }}
          />
        </div>
      </div>

      {/* Compact 2-Column Calculator */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label
            htmlFor="product-shipping-zone"
            className="sr-only"
          >
            Delivery Zone
          </label>
          <select
            id="product-shipping-zone"
            value={zoneId}
            onChange={(e) => handleZoneChange(e.target.value as ShippingZoneId)}
            className="w-full rounded-lg border border-[#DCE3EC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0B1320] focus:border-[#ff003eeb] focus:outline-none"
          >
            {SHIPPING_ZONES.map((zone) => (
              <option key={zone.id} value={zone.id}>
                Zone: {zone.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="product-shipping-method"
            className="sr-only"
          >
            Shipping Method
          </label>
          <select
            id="product-shipping-method"
            value={methodId}
            onChange={(e) => handleMethodChange(e.target.value as ShippingMethodId)}
            className="w-full rounded-lg border border-[#DCE3EC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0B1320] focus:border-[#ff003eeb] focus:outline-none"
          >
            {SHIPPING_METHODS.map((method) => {
              const preview = calculateShippingStrategy(effectiveSubtotal, zoneId, method.id);
              const costText = preview.isFreeShipping
                ? 'FREE'
                : convertPrice(preview.shippingCostLkr).formatted;
              return (
                <option key={method.id} value={method.id}>
                  {method.label} ({costText})
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {/* Compact Single-Row Summary & Strategy Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1 text-xs">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[#334155]">
          <span>
            Shipping:{' '}
            <strong
              className={
                calculation.isFreeShipping ? 'text-[#2E6B12]' : 'text-[#0B1320]'
              }
            >
              {calculation.isFreeShipping
                ? 'FREE'
                : convertPrice(calculation.shippingCostLkr).formatted}
            </strong>
          </span>
          <span className="text-slate-300" aria-hidden="true">|</span>
          <span>
            Est. Total:{' '}
            <strong className="text-[#C2002F]">
              {convertPrice(calculation.estimatedTotalLkr).formatted}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[#475569]">
          <span>{calculation.etaLabel}</span>
          <button
            type="button"
            onClick={() => setShowStrategyDetails((prev) => !prev)}
            className="font-semibold text-[#C2002F] hover:underline"
            aria-expanded={showStrategyDetails}
          >
            {showStrategyDetails ? 'Hide Policy' : 'Shipping Policy'}
          </button>
        </div>
      </div>

      {showStrategyDetails && (
        <div className="rounded-lg border border-[#FF003E]/30 bg-white p-2.5 text-[11px] text-[#475569] space-y-1">
          <p>
            <strong>Free Shipping:</strong> Orders over{' '}
            {convertPrice(FREE_SHIPPING_THRESHOLD_LKR).formatted} ship{' '}
            <strong>FREE</strong> island-wide across Sri Lanka (Standard &amp; COD) via Pronto,
            Prompt, Fardar, or Domex.
          </p>
          <p>
            <strong>Under {convertPrice(FREE_SHIPPING_THRESHOLD_LKR).formatted}:</strong>{' '}
            {convertPrice(250).formatted} Central Province · {convertPrice(350).formatted}{' '}
            Colombo/Western · {convertPrice(450).formatted} Island-Wide (cap &lt;{' '}
            {STANDARD_COURIER_WEIGHT_CAP_KG.toFixed(2)} kg, 2:00 PM daily dispatch cutoff).
          </p>
        </div>
      )}
    </section>
  );
};

export default ProductShippingEstimator;
