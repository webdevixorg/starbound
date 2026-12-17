'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  ExternalLink,
  Hash,
  Link2,
  MessageCircle,
  Plus,
  Share2,
} from 'lucide-react';
import { LOGIVIS_BRAND } from '@/config/brand';
import {
  SRI_LANKA_HASHTAG_PACKS,
  buildTrackedUtmUrl,
  buildWhatsAppOrderLink,
} from '@/services/apiSocialMarketing';

interface UtmAndHashtagToolsProps {
  defaultProductSlug?: string;
  defaultProductTitle?: string;
  defaultProductSku?: string;
  defaultPromoCode?: string;
  defaultVehicle?: string;
  brandSocials?: Record<string, string>;
  onInsertHashtags?: (tags: string[]) => void;
}

export default function UtmAndHashtagTools({
  defaultProductSlug = '',
  defaultProductTitle = '',
  defaultProductSku = '',
  defaultPromoCode = '',
  defaultVehicle = '',
  brandSocials,
  onInsertHashtags,
}: UtmAndHashtagToolsProps) {
  const [pathOrSlug, setPathOrSlug] = useState(
    defaultProductSlug ? `/shop/${defaultProductSlug}` : '/shop'
  );
  const [utmSource, setUtmSource] = useState('facebook');
  const [utmMedium, setUtmMedium] = useState('organic_social');
  const [utmCampaign, setUtmCampaign] = useState('logivis_monthly_service');
  const [promoCode, setPromoCode] = useState(defaultPromoCode || '');
  const [waNote, setWaNote] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const trackedUrl = useMemo(
    () =>
      buildTrackedUtmUrl({
        pathOrSlug,
        utmSource,
        utmMedium,
        utmCampaign,
        promoCode,
      }),
    [pathOrSlug, utmSource, utmMedium, utmCampaign, promoCode]
  );

  const whatsappAdUrl = useMemo(
    () =>
      buildWhatsAppOrderLink({
        productTitle: defaultProductTitle || undefined,
        sku: defaultProductSku || undefined,
        promoCode: promoCode || undefined,
        targetVehicle: defaultVehicle || undefined,
        customNote: waNote.trim() || undefined,
      }),
    [defaultProductTitle, defaultProductSku, promoCode, defaultVehicle, waNote]
  );

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  const socialChannels = [
    { name: 'Facebook Page', url: brandSocials?.facebook || LOGIVIS_BRAND.socials.facebook },
    { name: 'Instagram', url: brandSocials?.instagram || LOGIVIS_BRAND.socials.instagram },
    { name: 'TikTok', url: brandSocials?.tiktok || LOGIVIS_BRAND.socials.tiktok },
    { name: 'YouTube', url: brandSocials?.youtube || LOGIVIS_BRAND.socials.youtube },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* UTM Campaign Link Builder */}
        <div className="bg-white/95 rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">UTM Campaign Link Builder</h3>
              <p className="text-xs text-slate-500">
                Track clicks & promo conversions across Facebook, Instagram, TikTok & WhatsApp
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                Destination Path or Product Slug
              </label>
              <input
                type="text"
                value={pathOrSlug}
                onChange={(e) => setPathOrSlug(e.target.value)}
                placeholder="/shop or /shop/product-slug"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:border-[#FF003E] outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Source (utm_source)
                </label>
                <select
                  value={utmSource}
                  onChange={(e) => setUtmSource(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white outline-none"
                >
                  <option value="facebook">facebook</option>
                  <option value="instagram">instagram</option>
                  <option value="tiktok">tiktok</option>
                  <option value="whatsapp">whatsapp</option>
                  <option value="youtube">youtube</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Medium (utm_medium)
                </label>
                <select
                  value={utmMedium}
                  onChange={(e) => setUtmMedium(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white outline-none"
                >
                  <option value="organic_social">organic_social</option>
                  <option value="paid_social">paid_social</option>
                  <option value="reel">reel</option>
                  <option value="story">story</option>
                  <option value="broadcast">broadcast</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Campaign Slug
                </label>
                <input
                  type="text"
                  value={utmCampaign}
                  onChange={(e) => setUtmCampaign(e.target.value)}
                  placeholder="monsoon_wipers_sale"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:border-[#FF003E] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Promo Code (Optional)
                </label>
                <input
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  placeholder="CREW5"
                  className="w-full px-3.5 py-2 text-sm font-mono rounded-xl border border-slate-200 focus:border-[#FF003E] outline-none"
                />
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl border border-slate-200 p-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Generated Tracked URL
              </div>
              <p className="text-xs font-mono text-slate-800 break-all">{trackedUrl}</p>
              <div className="flex items-center gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={() => handleCopy('utm', trackedUrl)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-[#C2002F] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  {copiedKey === 'utm' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'utm' ? 'Copied!' : 'Copy Tracked URL'}
                </button>
                <a
                  href={trackedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  Test Link
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Click-to-WhatsApp Ad Link Builder */}
        <div className="bg-white/95 rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Click-to-WhatsApp Ad Link</h3>
              <p className="text-xs text-slate-500">
                Pre-filled inquiry links for Facebook/Instagram CTAs ({LOGIVIS_BRAND.phoneDisplay})
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              Extra Pre-Filled Customer Note (Optional)
            </label>
            <textarea
              rows={3}
              value={waNote}
              onChange={(e) => setWaNote(e.target.value)}
              placeholder="e.g. Please confirm availability for Colombo express courier today."
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:border-emerald-500 outline-none"
            />
          </div>

          <div className="bg-emerald-50/60 rounded-xl border border-emerald-200 p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 mb-1">
              WhatsApp Fitment Desk Link
            </div>
            <p className="text-xs font-mono text-emerald-950 break-all line-clamp-3">
              {whatsappAdUrl}
            </p>
            <div className="flex items-center gap-2 mt-3">
              <button
                type="button"
                onClick={() => handleCopy('wa-link', whatsappAdUrl)}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                {copiedKey === 'wa-link' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'wa-link' ? 'Copied!' : 'Copy WhatsApp Link'}
              </button>
              <a
                href={whatsappAdUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-white border border-emerald-200 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                Open WhatsApp
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Connected Brand Channels */}
          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <Share2 className="w-3.5 h-3.5 text-[#C2002F]" />
                Logivis Official Channels
              </span>
              <Link
                href="/admin/company-details"
                className="text-xs font-semibold text-[#C2002F] hover:underline"
              >
                Edit Handles →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {socialChannels.map((ch) => (
                <a
                  key={ch.name}
                  href={ch.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-xs font-semibold text-slate-700 flex items-center justify-between transition-colors"
                >
                  <span>{ch.name}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Curated Sri Lankan Automotive Hashtag Packs */}
      <div className="bg-white/95 rounded-2xl border border-slate-200/80 p-6 shadow-xs">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FFF0F3] text-[#C2002F] flex items-center justify-center">
              <Hash className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Sri Lankan Automotive Hashtag Library</h3>
              <p className="text-xs text-slate-500">
                Curated high-intent tag sets for Sri Lankan car owners & JDM/Hybrid clubs
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {SRI_LANKA_HASHTAG_PACKS.map((pack) => (
            <div
              key={pack.id}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h4 className="text-sm font-bold text-slate-900">{pack.name}</h4>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                    {pack.category}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {pack.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-xs font-medium px-2 py-0.5 rounded-md bg-white border border-slate-200/80 text-slate-700"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-200/60">
                <button
                  type="button"
                  onClick={() => handleCopy(pack.id, pack.tags.join(' '))}
                  className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
                >
                  {copiedKey === pack.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === pack.id ? 'Copied' : 'Copy All'}
                </button>
                {onInsertHashtags && (
                  <button
                    type="button"
                    onClick={() => onInsertHashtags(pack.tags)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#FFF0F3] hover:bg-[#ff003eeb] text-[#C2002F] hover:text-white border border-[#FF003E]/25 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add to Active Post
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
