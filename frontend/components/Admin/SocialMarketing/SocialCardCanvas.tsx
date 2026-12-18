'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Download, Image as ImageIcon, Sparkles } from 'lucide-react';
import { LOGIVIS_BRAND } from '@/config/brand';

export type SocialGraphicFormat = 'square' | 'story' | 'banner';
export type SocialGraphicTheme = 'crimson' | 'midnight' | 'showroom';

interface SocialCardCanvasProps {
  headline: string;
  badge: string;
  priceLkr?: number | null;
  comparePriceLkr?: number | null;
  vehicleLabel?: string;
  promoCode?: string;
  productImageUrl?: string;
  onHeadlineChange?: (v: string) => void;
  onBadgeChange?: (v: string) => void;
}

const FORMAT_DIMENSIONS: Record<
  SocialGraphicFormat,
  { width: number; height: number; label: string; ratioLabel: string }
> = {
  square: { width: 1080, height: 1080, label: 'IG / FB Square', ratioLabel: '1080 × 1080' },
  story: { width: 1080, height: 1920, label: 'Story / TikTok', ratioLabel: '1080 × 1920' },
  banner: { width: 1200, height: 630, label: 'FB Link Banner', ratioLabel: '1200 × 630' },
};

const THEMES: Record<
  SocialGraphicTheme,
  {
    label: string;
    bgStart: string;
    bgEnd: string;
    accent: string;
    textPrimary: string;
    textSecondary: string;
    cardBg: string;
    badgeBg: string;
    badgeText: string;
  }
> = {
  crimson: {
    label: 'Crimson Pro',
    bgStart: '#14080E',
    bgEnd: '#3B0617',
    accent: '#FF003E',
    textPrimary: '#FFFFFF',
    textSecondary: '#E2E8F0',
    cardBg: 'rgba(255,255,255,0.08)',
    badgeBg: '#FF003E',
    badgeText: '#FFFFFF',
  },
  midnight: {
    label: 'Midnight Garage',
    bgStart: '#0B1320',
    bgEnd: '#1E293B',
    accent: '#00D4FF',
    textPrimary: '#FFFFFF',
    textSecondary: '#CBD5E1',
    cardBg: 'rgba(255,255,255,0.07)',
    badgeBg: '#FF003E',
    badgeText: '#FFFFFF',
  },
  showroom: {
    label: 'Clean Showroom',
    bgStart: '#FFFFFF',
    bgEnd: '#F1F5F9',
    accent: '#C2002F',
    textPrimary: '#0B1320',
    textSecondary: '#475569',
    cardBg: '#FFFFFF',
    badgeBg: '#C2002F',
    badgeText: '#FFFFFF',
  },
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export default function SocialCardCanvas({
  headline,
  badge,
  priceLkr,
  comparePriceLkr,
  vehicleLabel,
  promoCode,
  productImageUrl,
  onHeadlineChange,
  onBadgeChange,
}: SocialCardCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [format, setFormat] = useState<SocialGraphicFormat>('square');
  const [theme, setTheme] = useState<SocialGraphicTheme>('crimson');
  const [customSubline, setCustomSubline] = useState(
    '1–2 Business Day Island-Wide Courier • Free Over Rs. 5,000'
  );
  const [imageLoadNote, setImageLoadNote] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dims = FORMAT_DIMENSIONS[format];
    const palette = THEMES[theme];
    canvas.width = dims.width;
    canvas.height = dims.height;

    const renderScene = (loadedImg: HTMLImageElement | null) => {
      const { width: W, height: H } = dims;

      // Background gradient
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, palette.bgStart);
      bgGrad.addColorStop(1, palette.bgEnd);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Decorative accent glows
      const glow = ctx.createRadialGradient(W * 0.85, H * 0.15, 20, W * 0.85, H * 0.15, W * 0.6);
      glow.addColorStop(0, theme === 'showroom' ? 'rgba(255,0,62,0.10)' : 'rgba(255,0,62,0.28)');
      glow.addColorStop(1, 'rgba(255,0,62,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      // Top crimson accent bar
      ctx.fillStyle = '#FF003E';
      ctx.fillRect(0, 0, W, 12);

      const pad = format === 'banner' ? 56 : 72;

      // Header brand + badge
      ctx.fillStyle = palette.textPrimary;
      ctx.font = `800 ${format === 'banner' ? 28 : 34}px Inter, system-ui, sans-serif`;
      ctx.fillText('LOGIVIS AUTOMOTIVE', pad, pad + 32);

      ctx.fillStyle = palette.textSecondary;
      ctx.font = `600 ${format === 'banner' ? 18 : 22}px Inter, system-ui, sans-serif`;
      ctx.fillText('SRI LANKA • 100% GENUINE PARTS', pad, pad + 62);

      // Top-right badge pill
      const badgeText = (badge || '100% GENUINE OEM').toUpperCase();
      ctx.font = `800 ${format === 'banner' ? 20 : 24}px Inter, system-ui, sans-serif`;
      const badgeW = ctx.measureText(badgeText).width + 44;
      const badgeH = format === 'banner' ? 44 : 52;
      drawRoundedRect(ctx, W - pad - badgeW, pad, badgeW, badgeH, 999);
      ctx.fillStyle = palette.badgeBg;
      ctx.fill();
      ctx.fillStyle = palette.badgeText;
      ctx.fillText(badgeText, W - pad - badgeW + 22, pad + (format === 'banner' ? 29 : 34));

      const discountPct =
        comparePriceLkr && priceLkr && comparePriceLkr > priceLkr
          ? Math.round(((comparePriceLkr - priceLkr) / comparePriceLkr) * 100)
          : 0;

      if (format === 'banner') {
        // Horizontal split layout for 1200x630
        const imgBoxSize = 360;
        const imgX = W - pad - imgBoxSize;
        const imgY = 140;

        drawRoundedRect(ctx, imgX, imgY, imgBoxSize, imgBoxSize, 28);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        if (loadedImg) {
          const scale = Math.min(
            (imgBoxSize - 40) / loadedImg.width,
            (imgBoxSize - 40) / loadedImg.height
          );
          const dw = loadedImg.width * scale;
          const dh = loadedImg.height * scale;
          ctx.drawImage(loadedImg, imgX + (imgBoxSize - dw) / 2, imgY + (imgBoxSize - dh) / 2, dw, dh);
        } else {
          ctx.fillStyle = '#94A3B8';
          ctx.font = '700 22px Inter, system-ui, sans-serif';
          ctx.fillText('LOGIVIS CATALOG', imgX + 82, imgY + imgBoxSize / 2);
        }

        const textMaxW = W - pad * 2 - imgBoxSize - 44;
        ctx.fillStyle = palette.textPrimary;
        ctx.font = '800 46px Inter, system-ui, sans-serif';
        const lines = wrapCanvasText(ctx, headline || 'Genuine OEM Auto Parts', textMaxW, 3);
        let y = 200;
        for (const line of lines) {
          ctx.fillText(line, pad, y);
          y += 56;
        }

        if (vehicleLabel) {
          y += 10;
          ctx.fillStyle = palette.accent;
          ctx.font = '700 24px Inter, system-ui, sans-serif';
          ctx.fillText(`Fits: ${vehicleLabel.slice(0, 42)}`, pad, y);
          y += 42;
        }

        if (priceLkr && priceLkr > 0) {
          y += 14;
          ctx.fillStyle = theme === 'showroom' ? '#C2002F' : '#FFFFFF';
          ctx.font = '900 50px Inter, system-ui, sans-serif';
          ctx.fillText(`Rs. ${Math.round(priceLkr).toLocaleString()}`, pad, y);
          if (discountPct > 0 && comparePriceLkr) {
            ctx.fillStyle = palette.textSecondary;
            ctx.font = '600 24px Inter, system-ui, sans-serif';
            ctx.fillText(
              `Was Rs. ${Math.round(comparePriceLkr).toLocaleString()} (-${discountPct}%)`,
              pad,
              y + 34
            );
          }
        }
      } else {
        // Vertical layout for Square (1080x1080) & Story (1080x1920)
        const isStory = format === 'story';
        const imgBoxW = W - pad * 2;
        const imgBoxH = isStory ? 760 : 450;
        const imgY = pad + (isStory ? 140 : 100);

        drawRoundedRect(ctx, pad, imgY, imgBoxW, imgBoxH, 32);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        if (theme === 'showroom') {
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 3;
          ctx.stroke();
        }

        if (loadedImg) {
          const paddingInner = 48;
          const scale = Math.min(
            (imgBoxW - paddingInner * 2) / loadedImg.width,
            (imgBoxH - paddingInner * 2) / loadedImg.height
          );
          const dw = loadedImg.width * scale;
          const dh = loadedImg.height * scale;
          ctx.drawImage(loadedImg, pad + (imgBoxW - dw) / 2, imgY + (imgBoxH - dh) / 2, dw, dh);
        } else {
          ctx.fillStyle = '#64748B';
          ctx.font = '700 30px Inter, system-ui, sans-serif';
          const fallbackLabel = 'LOGIVIS AUTOMOTIVE • SRI LANKA';
          const tw = ctx.measureText(fallbackLabel).width;
          ctx.fillText(fallbackLabel, pad + (imgBoxW - tw) / 2, imgY + imgBoxH / 2);
        }

        if (discountPct > 0) {
          const discLabel = `-${discountPct}% OFF`;
          ctx.font = '900 32px Inter, system-ui, sans-serif';
          const dw = ctx.measureText(discLabel).width + 44;
          drawRoundedRect(ctx, pad + 24, imgY + 24, dw, 62, 16);
          ctx.fillStyle = '#FF003E';
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(discLabel, pad + 46, imgY + 66);
        }

        let y = imgY + imgBoxH + (isStory ? 96 : 68);
        ctx.fillStyle = palette.textPrimary;
        ctx.font = `800 ${isStory ? 62 : 48}px Inter, system-ui, sans-serif`;
        const lines = wrapCanvasText(ctx, headline || 'Genuine OEM Auto Parts', W - pad * 2, isStory ? 3 : 2);
        for (const line of lines) {
          ctx.fillText(line, pad, y);
          y += isStory ? 74 : 58;
        }

        if (vehicleLabel) {
          y += 8;
          ctx.fillStyle = palette.accent;
          ctx.font = `700 ${isStory ? 32 : 26}px Inter, system-ui, sans-serif`;
          ctx.fillText(`✓ Verified Fitment: ${vehicleLabel.slice(0, 44)}`, pad, y);
          y += isStory ? 62 : 48;
        }

        if (priceLkr && priceLkr > 0) {
          y += isStory ? 28 : 12;
          ctx.fillStyle = theme === 'showroom' ? '#C2002F' : '#FFFFFF';
          ctx.font = `900 ${isStory ? 74 : 58}px Inter, system-ui, sans-serif`;
          const priceStr = `Rs. ${Math.round(priceLkr).toLocaleString()}`;
          ctx.fillText(priceStr, pad, y);

          if (promoCode) {
            const pText = `CODE: ${promoCode.toUpperCase()}`;
            ctx.font = `800 ${isStory ? 30 : 24}px Inter, system-ui, sans-serif`;
            const pw = ctx.measureText(pText).width + 40;
            const px = W - pad - pw;
            drawRoundedRect(ctx, px, y - (isStory ? 54 : 44), pw, isStory ? 64 : 52, 14);
            ctx.fillStyle = palette.cardBg;
            ctx.fill();
            ctx.strokeStyle = palette.accent;
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.fillStyle = palette.textPrimary;
            ctx.fillText(pText, px + 20, y - (isStory ? 12 : 10));
          }
        } else if (promoCode) {
          y += 16;
          ctx.fillStyle = palette.accent;
          ctx.font = `800 ${isStory ? 36 : 28}px Inter, system-ui, sans-serif`;
          ctx.fillText(`PROMO CODE: ${promoCode.toUpperCase()}`, pad, y);
        }
      }

      // Footer strip
      const footerH = format === 'banner' ? 74 : 96;
      ctx.fillStyle = theme === 'showroom' ? '#0B1320' : 'rgba(0,0,0,0.45)';
      ctx.fillRect(0, H - footerH, W, footerH);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${format === 'banner' ? 20 : 24}px Inter, system-ui, sans-serif`;
      ctx.fillText(
        customSubline.slice(0, 62),
        pad,
        H - footerH + (format === 'banner' ? 44 : 56)
      );

      const contactText = `logivis.com  •  WhatsApp ${LOGIVIS_BRAND.phoneDisplay}`;
      ctx.font = `800 ${format === 'banner' ? 20 : 24}px Inter, system-ui, sans-serif`;
      const cw = ctx.measureText(contactText).width;
      ctx.fillStyle = '#FF4D77';
      ctx.fillText(
        contactText,
        W - pad - cw,
        H - footerH + (format === 'banner' ? 44 : 56)
      );
    };

    if (!productImageUrl) {
      setImageLoadNote(null);
      renderScene(null);
      return;
    }

    let cancelled = false;

    const candidates: string[] = [productImageUrl];
    if (productImageUrl.endsWith('_full.webp')) {
      candidates.push(productImageUrl.replace(/_full\.webp$/, '_medium.webp'));
      candidates.push(productImageUrl.replace(/_full\.webp$/, '.webp'));
    }

    const loadCandidate = (index: number, withCors: boolean) => {
      if (cancelled) return;
      if (index >= candidates.length) {
        if (withCors) {
          // Retry once without crossOrigin so preview still displays even if third-party host lacks CORS headers
          loadCandidate(0, false);
        } else {
          setImageLoadNote('Could not load product image; rendered clean branded card instead.');
          renderScene(null);
        }
        return;
      }

      const img = new window.Image();
      if (withCors) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        if (!cancelled) {
          setImageLoadNote(
            withCors
              ? null
              : 'Product image loaded in preview (external host restricts direct PNG export).'
          );
          renderScene(img);
        }
      };
      img.onerror = () => {
        loadCandidate(index + 1, withCors);
      };
      img.src = candidates[index];
    };

    loadCandidate(0, true);

    return () => {
      cancelled = true;
    };
  }, [headline, badge, priceLkr, comparePriceLkr, vehicleLabel, promoCode, productImageUrl, format, theme, customSubline]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      const slug = (headline || 'logivis-promo')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40);
      link.download = `logivis-${format}-${slug || 'card'}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      setImageLoadNote('Unable to export PNG due to image CORS restriction.');
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Controls */}
      <div className="xl:col-span-5 space-y-5 bg-white/90 backdrop-blur-xl rounded-2xl border border-slate-200/80 p-6 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#FFF0F3] text-[#C2002F] flex items-center justify-center">
            <ImageIcon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Branded Promo Card Studio</h3>
            <p className="text-xs text-slate-500">Export ready-to-post PNG graphics in Logivis brand framing</p>
          </div>
        </div>

        {/* Format picker */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
            Canvas Format
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(FORMAT_DIMENSIONS) as SocialGraphicFormat[]).map((key) => {
              const item = FORMAT_DIMENSIONS[key];
              const active = format === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFormat(key)}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    active
                      ? 'bg-[#FFF0F3] border-[#FF003E] text-[#C2002F] shadow-2xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
                  }`}
                >
                  <div className="text-xs font-bold">{item.label}</div>
                  <div className="text-[11px] opacity-75">{item.ratioLabel}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Theme picker */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
            Visual Theme
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(THEMES) as SocialGraphicTheme[]).map((key) => {
              const active = theme === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTheme(key)}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold transition-all ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {THEMES[key].label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
            Card Headline
          </label>
          <input
            type="text"
            value={headline}
            onChange={(e) => onHeadlineChange?.(e.target.value)}
            maxLength={80}
            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:border-[#FF003E] focus:ring-2 focus:ring-[#FF003E]/15 outline-none"
            placeholder="e.g. Genuine Toyota Aqua NHP10 Brake Pads"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Top Badge
            </label>
            <input
              type="text"
              value={badge}
              onChange={(e) => onBadgeChange?.(e.target.value)}
              maxLength={24}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:border-[#FF003E] focus:ring-2 focus:ring-[#FF003E]/15 outline-none"
              placeholder="100% GENUINE OEM"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Footer Tagline
            </label>
            <input
              type="text"
              value={customSubline}
              onChange={(e) => setCustomSubline(e.target.value)}
              maxLength={65}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:border-[#FF003E] focus:ring-2 focus:ring-[#FF003E]/15 outline-none"
            />
          </div>
        </div>

        {imageLoadNote && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            {imageLoadNote}
          </p>
        )}

        <button
          type="button"
          onClick={handleDownload}
          className="w-full py-3 px-4 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
        >
          <Download className="w-4 h-4" />
          Download High-Res PNG ({FORMAT_DIMENSIONS[format].ratioLabel})
        </button>
      </div>

      {/* Live Preview */}
      <div className="xl:col-span-7 bg-slate-900/5 border border-slate-200/80 rounded-2xl p-6 flex flex-col items-center justify-center">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 mb-3">
          <Sparkles className="w-3.5 h-3.5 text-[#C2002F]" />
          Live Export Preview — {FORMAT_DIMENSIONS[format].label}
        </div>
        <canvas
          ref={canvasRef}
          className={`rounded-xl shadow-lg border border-slate-200 bg-white ${
            format === 'story' ? 'max-h-[540px] w-auto' : 'max-w-full max-h-[480px] h-auto'
          }`}
        />
      </div>
    </div>
  );
}
