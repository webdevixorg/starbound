'use client';

import React, { useState } from 'react';
import { SocialShareCardPayload } from '@/services/apiAiEngine';
import { useCart } from '@/context/CartContext';
import useToast from '@/hooks/useToast';
import { formatCurrency } from '@/helpers/common';

interface SocialShareCardProps {
  shareCard: SocialShareCardPayload;
  productTitle?: string;
  bundleTotalLkr?: number;
  vehicleLabel?: string;
  onUnlocked?: (promoCode: string) => void;
}

const SocialShareCard: React.FC<SocialShareCardProps> = ({
  shareCard,
  productTitle,
  bundleTotalLkr,
  vehicleLabel,
  onUnlocked,
}) => {
  const { dispatch } = useCart();
  const { showToast } = useToast();
  const [unlocked, setUnlocked] = useState(false);

  if (!shareCard?.should_display) {
    return null;
  }

  const promoCode = shareCard.promo_code || 'CREW5';
  const shareUrl =
    shareCard.share_url ||
    (typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?ref=WA_SHARE&promo=${promoCode}`
      : `https://logivis.com/shop?ref=WA_SHARE&promo=${promoCode}`);

  const whatsappText = [
    `🚗 Logivis Automotive Verified Deal${vehicleLabel ? ` (${vehicleLabel})` : ''}`,
    productTitle ? `Part: ${productTitle}` : '',
    bundleTotalLkr ? `Bundle Price: ${formatCurrency(bundleTotalLkr)}` : '',
    `Use code ${promoCode} for an extra 5% off + 1–2 day island-wide Sri Lanka courier:`,
    shareUrl,
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

  const unlockPromo = () => {
    dispatch({ type: 'SET_PROMO_CODE', payload: { promoCode } });
    setUnlocked(true);
    showToast(`Code ${promoCode} unlocked (extra 5% savings) and applied to your cart!`, 'success');
    onUnlocked?.(promoCode);
  };

  const handleCopyDealLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      unlockPromo();
    } catch {
      unlockPromo();
    }
  };

  return (
    <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-3.5 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#047857]">
            Share-to-Unlock • Car Club Bonus
          </span>
          <h4 className="font-heading text-xs font-bold text-[#0F172A] mt-0.5">
            {shareCard.share_title || 'Share with Your Car Club & Unlock 5% Off'}
          </h4>
        </div>
        <span className="font-mono text-[10px] font-bold bg-white border border-emerald-200 text-[#047857] px-2 py-0.5 rounded-md">
          {promoCode}
        </span>
      </div>

      <p className="text-[11px] text-[#334155] leading-relaxed">
        {shareCard.share_summary ||
          'Share this verified OEM deal card with Aqua Club Sri Lanka or Vezel Community LK to unlock an extra 5% reduction.'}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={unlockPromo}
          className="inline-flex items-center justify-center gap-1.5 flex-1 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-heading font-bold text-[11px] uppercase tracking-wider py-2 px-3 transition-colors"
        >
          <span>WhatsApp Deal Card</span>
        </a>
        <button
          type="button"
          onClick={handleCopyDealLink}
          className="rounded-xl bg-white hover:bg-emerald-100/70 border border-emerald-200 text-[#047857] font-bold text-[11px] py-2 px-3 transition-colors"
        >
          {unlocked ? '✓ CREW5 Applied' : 'Copy Link'}
        </button>
      </div>
    </div>
  );
};

export default SocialShareCard;
