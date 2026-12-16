'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Product } from '@/types/types';
import { AIPromotionsResponse } from '@/services/apiAiEngine';
import { useCart } from '@/context/CartContext';
import BundleCard from './BundleCard';
import SocialShareCard from './SocialShareCard';

interface BuyBoxPromoStripProps {
  promotions: AIPromotionsResponse | null;
  vehicleLabel?: string;
  onAskAI: (prompt?: string) => void;
}

/**
 * Calm, single-strip contextual persuasion bar inside the Buy Box.
 * Surfaces localized social proof, live tiered parcel savings, and a subtle AI fitment link
 * without adding popup clutter.
 */
export const ProductBuyBoxPromoStrip: React.FC<BuyBoxPromoStripProps> = ({
  promotions,
  vehicleLabel,
  onAskAI,
}) => {
  const { state: cartState } = useCart();

  if (!promotions) return null;

  const { social_proof_badge, tier_status, bundle_offer } = promotions;
  const hasAnySignal = Boolean(social_proof_badge || tier_status?.next_tier_hint);
  if (!hasAnySignal) return null;

  return (
    <div className="mt-3 mb-3 rounded-xl border border-[#DCE3EC] bg-gradient-to-r from-[#F8FAFC] via-white to-[#FFF5F7]/70 px-3.5 py-2.5 space-y-2">
      {social_proof_badge && (
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#2E6B12] leading-snug">
            <span className="w-1.5 h-1.5 rounded-full bg-[#5CAA2E] shrink-0" aria-hidden="true" />
            <span>{social_proof_badge}</span>
          </span>
          {cartState.promoCode && (
            <span className="shrink-0 font-mono text-[10px] font-bold text-[#C2002F] bg-[#FFF0F3] border border-[#FF003E]/25 px-1.5 py-0.5 rounded">
              {cartState.promoCode}
            </span>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#E8EEF5] text-[11px]">
        <span className="text-[#334155] font-medium leading-snug">
          {tier_status?.discount_percent > 0 ? (
            <>
              <strong className="text-[#2E6B12]">{tier_status.label}</strong>
              {tier_status.items_to_next_tier > 0 && ` • ${tier_status.next_tier_hint}`}
            </>
          ) : bundle_offer?.is_available && bundle_offer.savings_label ? (
            <>
              Pair a service item in this parcel &amp;{' '}
              <strong className="text-[#C2002F]">{bundle_offer.savings_label}</strong>
            </>
          ) : (
            tier_status?.next_tier_hint
          )}
        </span>

        <button
          type="button"
          onClick={() =>
            onAskAI(
              vehicleLabel
                ? `Confirm fitment and best maintenance pairing for my ${vehicleLabel}`
                : 'Confirm fitment for my chassis and best bundle savings'
            )
          }
          className="shrink-0 font-heading font-bold text-[11px] text-[#C2002F] hover:text-[#990025] hover:underline transition-colors"
        >
          Ask AI Fitment →
        </button>
      </div>
    </div>
  );
};

interface ProductPromoSidebarProps {
  product: Product;
  promotions: AIPromotionsResponse | null;
  vehicleLabel?: string;
  onAskAI: (prompt?: string) => void;
}

/**
 * Sticky right-hand personalized conversion rail beside the product tabs.
 * Uses progressive disclosure (collapsible car-club card) so shoppers stay focused
 * on specs while seeing genuinely relevant service pairings.
 */
export const ProductPromoSidebar: React.FC<ProductPromoSidebarProps> = ({
  product,
  promotions,
  vehicleLabel,
  onAskAI,
}) => {
  const [showShareDrawer, setShowShareDrawer] = useState(false);

  const pitch = promotions?.personalized_pitch;
  const bundle = promotions?.bundle_offer;
  const shareCard = promotions?.social_share_card;
  const tierStatus = promotions?.tier_status;

  const fallbackProduct = {
    id: product.id,
    title: product.title,
    slug: product.slug,
    price: Number(product.price) || 0,
    image: product.images?.[0]?.image_path || '',
  };

  return (
    <aside
      aria-label="Personalized service advisor and parcel savings"
      className="space-y-4 lg:sticky lg:top-24"
    >
      {/* 1. Personalized Mechanic Note */}
      <div className="rounded-2xl bg-white border border-[#DCE3EC] shadow-xs p-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#C2002F]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#ff003eeb]" aria-hidden="true" />
              Parts Specialist Note
            </span>
            <h3 className="font-heading text-sm font-bold text-[#0B1320] mt-0.5 leading-snug">
              {pitch?.headline ||
                (vehicleLabel ? `Tailored for your ${vehicleLabel}` : 'Smart One-Parcel Service Pick')}
            </h3>
          </div>
          {tierStatus && (
            <span className="shrink-0 rounded-full bg-[#F4F7FB] border border-[#DCE3EC] px-2.5 py-0.5 text-[10px] font-bold text-[#334155]">
              Tier {tierStatus.level}/3
            </span>
          )}
        </div>

        <p className="text-xs text-[#475569] leading-relaxed">
          {pitch?.mechanic_tip ||
            'Genuine OEM specification verified for Sri Lankan conditions. Combine companion maintenance parts into one parcel to unlock automatic 8%–12% savings.'}
        </p>

        {pitch?.value_points && pitch.value_points.length > 0 && (
          <ul className="space-y-1.5 pt-2 border-t border-[#E8EEF5]">
            {pitch.value_points.map((point, idx) => (
              <li key={idx} className="flex items-start gap-2 text-[11px] text-[#334155]">
                <span className="text-[#5CAA2E] font-bold leading-4 shrink-0">✓</span>
                <span className="leading-4">{point}</span>
              </li>
            ))}
          </ul>
        )}

        <button
          type="button"
          onClick={() =>
            onAskAI(
              vehicleLabel
                ? `Does ${product.title} fit my ${vehicleLabel}, and what should I replace with it?`
                : `Does ${product.title} fit my vehicle? Check my chassis code.`
            )
          }
          className="w-full rounded-xl bg-[#F4F7FB] hover:bg-[#FFF0F3] border border-[#DCE3EC] hover:border-[#FF003E]/35 text-[#0B1320] hover:text-[#C2002F] font-heading font-bold text-xs py-2.5 px-3 transition-colors flex items-center justify-between"
        >
          <span>Check fitment with AI Advisor</span>
          <span aria-hidden="true">→</span>
        </button>
      </div>

      {/* 2. Native Smart Service Parcel Combo */}
      {bundle?.is_available && bundle.items && bundle.items.length > 0 ? (
        <BundleCard bundle={bundle} fallbackProduct={fallbackProduct} />
      ) : (
        <div className="rounded-2xl border border-[#DCE3EC] bg-white p-4 space-y-2.5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#C2002F]">
              Multi-Item Parcel Rebate
            </span>
            <span className="text-[10px] font-bold text-[#2E6B12] bg-[#EFF8E9] border border-[#5CAA2E]/30 px-2 py-0.5 rounded-full">
              Up to 12% Off
            </span>
          </div>
          <p className="text-xs text-[#475569] leading-relaxed">
            Pair <strong>2 items for 8% off</strong> or <strong>3+ items for 12% off</strong>{' '}
            plus subsidized express island-wide courier — applied automatically at checkout.
          </p>
          <a
            href="#related-maintenance-parts"
            className="inline-flex items-center gap-1 text-xs font-heading font-bold text-[#C2002F] hover:underline"
          >
            Browse companion parts below →
          </a>
        </div>
      )}

      {/* 3. Quiet Collapsible Car Club 5% Share Unlock */}
      {shareCard?.should_display && (
        <div className="rounded-2xl border border-[#DCE3EC] bg-white overflow-hidden shadow-xs">
          <button
            type="button"
            onClick={() => setShowShareDrawer((prev) => !prev)}
            aria-expanded={showShareDrawer}
            className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[#F8FAFC] transition-colors"
          >
            <div className="min-w-0">
              <span className="block text-xs font-heading font-bold text-[#0B1320]">
                Car Club Share Bonus (Extra 5% Off)
              </span>
              <span className="block text-[11px] text-[#64748B] truncate">
                Optional WhatsApp share unlock • Code {shareCard.promo_code || 'CREW5'}
              </span>
            </div>
            <span className="text-xs font-bold text-[#475569] shrink-0">
              {showShareDrawer ? '−' : '+'}
            </span>
          </button>

          {showShareDrawer && (
            <div className="px-3 pb-3 pt-1 border-t border-[#E8EEF5]">
              <SocialShareCard
                shareCard={shareCard}
                productTitle={product.title}
                bundleTotalLkr={bundle?.discounted_total_lkr}
                vehicleLabel={vehicleLabel}
              />
            </div>
          )}
        </div>
      )}
    </aside>
  );
};

interface PostAddToCartPromoSheetProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product;
  promotions: AIPromotionsResponse | null;
}

/**
 * Calm, intent-triggered confirmation sheet shown ONLY after the shopper clicks Add to Cart.
 * Surfaces a single companion bundle option or checkout shortcut without interrupting browsing.
 */
export const PostAddToCartPromoSheet: React.FC<PostAddToCartPromoSheetProps> = ({
  isOpen,
  onClose,
  product,
  promotions,
}) => {
  if (!isOpen) return null;

  const bundle = promotions?.bundle_offer;
  const tierStatus = promotions?.tier_status;
  const fallbackProduct = {
    id: product.id,
    title: product.title,
    slug: product.slug,
    price: Number(product.price) || 0,
    image: product.images?.[0]?.image_path || '',
  };

  return (
    <div
      role="dialog"
      aria-label="Item added to cart and parcel savings"
      className="fixed bottom-20 right-5 z-50 w-[calc(100vw-2.5rem)] max-w-sm rounded-2xl bg-white/98 backdrop-blur-xl border border-[#DCE3EC] shadow-2xl p-4 space-y-3 animate-fade-in"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-6 h-6 rounded-full bg-[#EFF8E9] text-[#2E6B12] flex items-center justify-center text-xs font-bold shrink-0">
            ✓
          </span>
          <div className="min-w-0">
            <h4 className="font-heading text-xs font-bold text-[#0B1320]">
              Added to Your Service Parcel
            </h4>
            <p className="text-[11px] text-[#64748B] truncate">{product.title}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-slate-700 text-xs font-bold px-1"
          aria-label="Dismiss cart confirmation"
        >
          ✕
        </button>
      </div>

      {tierStatus && (
        <div className="rounded-xl bg-[#F4F7FB] border border-[#DCE3EC] px-3 py-2 text-[11px] text-[#334155]">
          <span className="font-bold text-[#0B1320]">{tierStatus.label}</span>
          {tierStatus.next_tier_hint && (
            <span className="block text-[#475569] mt-0.5">{tierStatus.next_tier_hint}</span>
          )}
        </div>
      )}

      {bundle?.is_available && bundle.items && bundle.items.length > 0 && (
        <BundleCard
          bundle={bundle}
          fallbackProduct={fallbackProduct}
          onAdded={() => {
            window.setTimeout(onClose, 900);
          }}
        />
      )}

      <div className="flex items-center gap-2 pt-1">
        <Link
          href="/shop/cart"
          onClick={onClose}
          className="flex-1 text-center rounded-xl border border-[#DCE3EC] bg-white hover:bg-[#F8FAFC] text-[#0B1320] font-heading font-bold text-xs py-2.5 px-3 transition-colors"
        >
          View Cart
        </Link>
        <Link
          href="/shop/checkout"
          onClick={onClose}
          className="flex-1 text-center rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] text-white font-heading font-bold text-xs uppercase tracking-wider py-2.5 px-3 transition-colors"
        >
          Checkout →
        </Link>
      </div>
    </div>
  );
};
