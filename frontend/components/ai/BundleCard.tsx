'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { BundleOffer } from '@/services/apiAiEngine';
import { useCart } from '@/context/CartContext';
import useToast from '@/hooks/useToast';
import { formatCurrency } from '@/helpers/common';

interface BundleCardProps {
  bundle: BundleOffer;
  fallbackProduct?: {
    id: number;
    title: string;
    slug?: string;
    price: number;
    image?: string;
  };
  onAdded?: (promoCode: string) => void;
}

const BundleCard: React.FC<BundleCardProps> = ({ bundle, fallbackProduct, onAdded }) => {
  const { dispatch } = useCart();
  const { showToast } = useToast();
  const [added, setAdded] = useState(false);

  if (!bundle?.is_available || !bundle.items || bundle.items.length === 0) {
    return null;
  }

  const regularTotal = bundle.items.reduce(
    (sum, item) => sum + (Number(item.regular_price_lkr) || 0),
    0
  );
  const discountedTotal =
    bundle.discounted_total_lkr && bundle.discounted_total_lkr > 0
      ? bundle.discounted_total_lkr
      : Math.round(regularTotal * 0.9);
  const promoCode = bundle.promo_code || 'COMBO10';

  const handleAddBundleToCart = () => {
    bundle.items?.forEach((item, index) => {
      const resolvedId =
        item.id ||
        (index === 0 && fallbackProduct?.id ? fallbackProduct.id : 900000 + index);
      dispatch({
        type: 'ADD_TO_CART',
        payload: {
          id: resolvedId,
          name: item.name,
          slug: item.slug || (index === 0 ? fallbackProduct?.slug : undefined),
          price: Number(item.regular_price_lkr) || 0,
          quantity: 1,
          image: item.image || (index === 0 ? fallbackProduct?.image || '' : ''),
        },
      });
    });

    dispatch({
      type: 'SET_PROMO_CODE',
      payload: { promoCode },
    });

    setAdded(true);
    showToast(
      `Bundle added to cart! Code ${promoCode} applied automatically for checkout.`,
      'success'
    );
    onAdded?.(promoCode);
  };

  return (
    <div className="rounded-2xl border border-[#FF003E]/35 bg-gradient-to-br from-[#FFF0F3] via-white to-[#F4F7FB] p-4 shadow-xs space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#C2002F]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#ff003eeb]" />
            Smart Courier Parcel Bundle
          </span>
          <h4 className="font-heading text-sm font-bold text-[#0B1320] leading-snug mt-0.5">
            {bundle.title || 'Complete Service Maintenance Combo'}
          </h4>
        </div>
        {bundle.savings_label && (
          <span className="shrink-0 rounded-full bg-[#EFF8E9] border border-[#5CAA2E]/35 text-[#2E6B12] text-[10px] font-bold px-2.5 py-0.5">
            {bundle.savings_label}
          </span>
        )}
      </div>

      <ul className="space-y-1.5 border-y border-[#E2E8F0] py-2.5">
        {bundle.items.map((item, idx) => (
          <li key={`${item.sku}-${idx}`} className="flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="font-semibold text-[#0B1320] truncate">{item.name}</p>
              <span className="font-mono text-[10px] text-[#64748B]">{item.sku}</span>
            </div>
            <span className="shrink-0 font-mono text-xs font-semibold text-[#334155]">
              {formatCurrency(item.regular_price_lkr)}
            </span>
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-between text-xs">
        <div>
          <span className="text-[#475569]">Bundle Total: </span>
          <span className="font-heading text-base font-extrabold text-[#0B1320]">
            {formatCurrency(discountedTotal)}
          </span>
          {regularTotal > discountedTotal && (
            <span className="ml-1.5 text-[11px] text-slate-400 line-through">
              {formatCurrency(regularTotal)}
            </span>
          )}
        </div>
        <span className="font-mono text-[11px] font-bold text-[#C2002F] bg-[#FFF0F3] border border-[#FF003E]/30 px-2 py-0.5 rounded-md">
          {promoCode}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleAddBundleToCart}
          className="flex-1 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] text-white font-heading font-bold text-xs uppercase tracking-wider py-2.5 px-3 transition-colors shadow-xs"
        >
          {added ? '✓ Bundle Added to Cart' : 'Add Bundle to Cart'}
        </button>
        {added && (
          <Link
            href="/shop/checkout"
            className="rounded-xl bg-[#5CAA2E] hover:bg-[#4B8F24] text-white font-heading font-bold text-xs uppercase tracking-wider py-2.5 px-3 transition-colors whitespace-nowrap"
          >
            Checkout →
          </Link>
        )}
      </div>
    </div>
  );
};

export default BundleCard;
