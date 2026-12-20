'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  Eye,
  Film,
  Hand,
  Image as ImageIcon,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Smartphone,
  Sparkles,
  Tag,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { fetchProducts } from '@/services/apiProducts';
import {
  DEFAULT_DETAILING_VIDEO_PRESETS,
  SRI_LANKA_VEHICLE_CHIPS,
  SocialVideoJobRecord,
  SocialVideoPresetsResponse,
  createSocialVideoJob,
  deleteSocialVideoJob,
  fetchSocialVideoJobs,
  fetchVideoPresets,
  previewSocialVideoPrompt,
  retrySocialVideoJob,
} from '@/services/apiSocialMarketing';
import { getPublicImageUrl } from '@/helpers/media';
import { normalizeImageUrl } from '@/utils/imageUtils';
import SafeImage from '@/components/UI/SafeImage';
import type { Product } from '@/types/types';

interface AiShortVideoStudioProps {
  selectedProduct: Product | null;
  onSelectProduct: (product: Product | null) => void;
  onGenerateCaptionForVideo?: (options: {
    product: Product | null;
    serviceLabel: string;
    targetVehicle: string;
  }) => void;
}

const ACTIVE_STATUSES = new Set([
  'QUEUED',
  'PREPARING',
  'GENERATING_BASE',
  'EXTENDING',
  'UPLOADING',
]);

function resolveProdImg(product: Product | null): string {
  if (!product) return '';
  const raw =
    (product.images && product.images.length > 0 && product.images[0]?.image_path) ||
    product.featured_image ||
    '';
  if (!raw) return '';
  return getPublicImageUrl('products', product.id, raw) || normalizeImageUrl(raw);
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

export default function AiShortVideoStudio({
  selectedProduct,
  onSelectProduct,
  onGenerateCaptionForVideo,
}: AiShortVideoStudioProps) {
  const [presets, setPresets] = useState<SocialVideoPresetsResponse>(
    DEFAULT_DETAILING_VIDEO_PRESETS
  );

  // Detailing product picker
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [productQuery, setProductQuery] = useState('');
  const [loadingProducts, setLoadingProducts] = useState(false);

  // Video generation controls
  const [categoryKey, setCategoryKey] = useState('exterior_detailing');
  const [serviceKey, setServiceKey] = useState('snow_foam_hand_wash');
  const [targetVehicle, setTargetVehicle] = useState('Toyota Aqua NHP10');
  const [sriLankaSetting, setSriLankaSetting] = useState('shaded_driveway');
  const [handStyle, setHandStyle] = useState('black_nitrile_gloves');
  const [durationSeconds, setDurationSeconds] = useState<number>(22);
  const [resolution, setResolution] = useState<'720p' | '1080p'>('720p');
  const [includeTextOverlay, setIncludeTextOverlay] = useState(false);
  const [customNotes, setCustomNotes] = useState('');

  // Prompt preview & override
  const [showPromptEditor, setShowPromptEditor] = useState(false);
  const [loadingPrompt, setLoadingPrompt] = useState(false);
  const [segment1Prompt, setSegment1Prompt] = useState('');
  const [segment2Prompt, setSegment2Prompt] = useState('');

  // Render jobs & active preview
  const [jobs, setJobs] = useState<SocialVideoJobRecord[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [showSafeZones, setShowSafeZones] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedCategory = useMemo(
    () => presets.categories.find((c) => c.key === categoryKey) || presets.categories[0],
    [presets.categories, categoryKey]
  );

  const selectedService = useMemo(
    () =>
      selectedCategory.services.find((s) => s.key === serviceKey) ||
      selectedCategory.services[0],
    [selectedCategory, serviceKey]
  );

  const activeJob = useMemo(() => {
    if (activeJobId) {
      const found = jobs.find((j) => j.id === activeJobId);
      if (found) return found;
    }
    return jobs[0] || null;
  }, [jobs, activeJobId]);

  const hasActiveRender = useMemo(
    () => jobs.some((j) => ACTIVE_STATUSES.has(j.status)),
    [jobs]
  );

  const loadDetailingProducts = useCallback(async (query = '') => {
    try {
      setLoadingProducts(true);
      const filters = query.trim() ? [{ type: 'query', name: query.trim() }] : [];
      const res: any = await fetchProducts('created_at', 1, 24, filters);
      const list: Product[] = Array.isArray(res) ? res : res?.results || [];
      setCatalogProducts(list);
    } catch (err) {
      console.error('Failed to load detailing products:', err);
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const loadJobs = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoadingJobs(true);
      const list = await fetchSocialVideoJobs();
      setJobs(list);
    } catch {
      // Backend migration may not have run yet; leave existing state intact
    } finally {
      if (!silent) setLoadingJobs(false);
    }
  }, []);

  useEffect(() => {
    fetchVideoPresets()
      .then((data) => {
        if (data?.categories?.length) setPresets(data);
      })
      .catch(() => {});
    loadDetailingProducts('');
    loadJobs(false);
  }, [loadDetailingProducts, loadJobs]);

  // Poll every 4 seconds while any video generation job is in progress
  useEffect(() => {
    if (!hasActiveRender) return;
    const timer = setInterval(() => {
      loadJobs(true);
    }, 4000);
    return () => clearInterval(timer);
  }, [hasActiveRender, loadJobs]);

  // Keep serviceKey valid when category changes
  const handleCategoryChange = (newCatKey: string) => {
    setCategoryKey(newCatKey);
    const cat = presets.categories.find((c) => c.key === newCatKey);
    if (cat && cat.services.length > 0) {
      setServiceKey(cat.services[0].key);
    }
    setSegment1Prompt('');
    setSegment2Prompt('');
  };

  const handlePreviewPrompts = async () => {
    setLoadingPrompt(true);
    try {
      const res = await previewSocialVideoPrompt({
        product_id: selectedProduct?.id ?? null,
        product_slug: selectedProduct?.slug ?? '',
        product_image_url: resolveProdImg(selectedProduct),
        category_key: categoryKey,
        service_key: selectedService.key,
        target_vehicle: targetVehicle.trim() || 'Toyota Aqua NHP10',
        sri_lanka_setting: sriLankaSetting,
        hand_style: handStyle,
        duration_seconds: durationSeconds,
        resolution,
        include_text_overlay: includeTextOverlay,
        custom_notes: customNotes.trim(),
      });
      setSegment1Prompt(res.segment_1_prompt);
      setSegment2Prompt(res.segment_2_prompt);
      setShowPromptEditor(true);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          'Could not fetch prompt preview from backend. Ensure backend migrations are applied.'
      );
    } finally {
      setLoadingPrompt(false);
    }
  };

  const handleGenerateVideo = async () => {
    if (!selectedProduct) {
      toast.warning('Please select a detailing product from your catalog first.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createSocialVideoJob({
        product_id: selectedProduct.id,
        product_slug: selectedProduct.slug || '',
        product_image_url: resolveProdImg(selectedProduct) || '',
        category_key: categoryKey,
        service_key: selectedService.key,
        target_vehicle: targetVehicle.trim() || 'Toyota Aqua NHP10',
        sri_lanka_setting: sriLankaSetting,
        hand_style: handStyle,
        duration_seconds: durationSeconds,
        resolution,
        include_text_overlay: includeTextOverlay,
        custom_notes: customNotes.trim(),
        segment_1_prompt_override: segment1Prompt.trim() || undefined,
        segment_2_prompt_override: segment2Prompt.trim() || undefined,
      });

      setJobs((prev) => [created, ...prev.filter((j) => j.id !== created.id)]);
      setActiveJobId(created.id);
      toast.success(
        `Started ${durationSeconds}s 9:16 AI detailing video render! This takes ~2–4 minutes.`
      );
    } catch (err: any) {
      const respData = err?.response?.data;
      let errMsg = '';
      if (typeof respData === 'string' && respData.trim() && !respData.includes('<html')) {
        errMsg = respData.trim().slice(0, 220);
      } else if (respData && typeof respData === 'object') {
        if (respData.detail) {
          errMsg = String(respData.detail);
        } else if (respData.error) {
          errMsg = String(respData.error);
        } else {
          const fieldErrors = Object.entries(respData)
            .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`)
            .join(' | ');
          if (fieldErrors) errMsg = fieldErrors;
        }
      }
      const statusCode = err?.response?.status;
      toast.error(
        errMsg ||
          `Failed to start AI video generation${statusCode ? ` (HTTP ${statusCode})` : ''}. Please try again.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetryJob = async (job: SocialVideoJobRecord) => {
    try {
      const updated = await retrySocialVideoJob(job.id);
      setJobs((prev) => prev.map((j) => (j.id === updated.id ? updated : j)));
      setActiveJobId(updated.id);
      toast.info('Re-queued video generation job.');
    } catch {
      toast.error('Failed to retry video job.');
    }
  };

  const handleDeleteJob = async (job: SocialVideoJobRecord) => {
    if (!window.confirm(`Delete generated video "${job.title}"?`)) return;
    try {
      await deleteSocialVideoJob(job.id);
      setJobs((prev) => prev.filter((j) => j.id !== job.id));
      if (activeJobId === job.id) setActiveJobId(null);
      toast.success('Video job deleted.');
    } catch {
      toast.error('Failed to delete video job.');
    }
  };

  const handleCopy = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(label);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      toast.error('Clipboard blocked by browser.');
    }
  };

  const selectedProductThumb = resolveProdImg(selectedProduct);

  return (
    <div className="space-y-6">
      {/* Specification Summary Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-[#1E0A14] to-slate-900 text-white p-5 border border-white/10 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#FF003E] text-white flex items-center justify-center shrink-0 shadow-md shadow-[#FF003E]/30">
              <Film className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight">
                AI Detailing Short Video Studio (Gemini Omni 1.2 Flash)
              </h2>
              <p className="text-xs text-slate-300 mt-0.5 max-w-2xl">
                Creates authentic <strong className="text-white">20–25s vertical (9:16)</strong>{' '}
                handheld Sri Lankan car detailing reels featuring your exact catalog product in
                use — <strong className="text-white">hands-only</strong>, natural ASMR foley,
                strictly formatted for YouTube Shorts, TikTok &amp; Facebook Reels.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15">
              9:16 Vertical
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15">
              20–25s MP4
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#FF003E]/25 border border-[#FF003E]/40 text-rose-200">
              Hands-Only • Sri Lanka
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* LEFT COLUMN: 3-Step Video Builder */}
        <div className="xl:col-span-7 space-y-5">
          {/* STEP 1: Select Detailing Product from Catalog */}
          <div className="bg-white/95 rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Tag className="w-4 h-4 text-[#C2002F]" />
                1. Select Detailing Product from Catalog <span className="text-[#C2002F]">*</span>
              </h3>
              {selectedProduct && (
                <button
                  type="button"
                  onClick={() => onSelectProduct(null)}
                  className="text-xs font-semibold text-slate-500 hover:text-[#C2002F] inline-flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  Change Product
                </button>
              )}
            </div>

            {selectedProduct ? (
              <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-[#FFF0F3]/60 border border-[#FF003E]/25">
                <div className="relative w-16 h-16 rounded-xl bg-white border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                  {selectedProductThumb ? (
                    <SafeImage
                      images={[{ image_path: selectedProductThumb }]}
                      alt={selectedProduct.title}
                      fill
                      sizes="64px"
                      className="object-contain p-1"
                      fallback="/images/placeholders/612x612.png"
                    />
                  ) : (
                    <ImageIcon className="w-5 h-5 text-slate-300" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {selectedProduct.title}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#C2002F]">
                      Rs.{' '}
                      {Math.round(
                        Number(selectedProduct.sale_price || selectedProduct.price || 0)
                      ).toLocaleString()}
                    </span>
                    {selectedProduct.sku && (
                      <span className="font-mono text-[11px] text-slate-500">
                        SKU: {selectedProduct.sku}
                      </span>
                    )}
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                      Product Image Locked as AI Reference
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={productQuery}
                      onChange={(e) => setProductQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && loadDetailingProducts(productQuery)}
                      placeholder="Search snow foam, wax, ceramic, polish, leather cleaner..."
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 focus:border-[#FF003E] outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => loadDetailingProducts(productQuery)}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-[#C2002F] text-white text-xs font-bold transition-colors"
                  >
                    Search
                  </button>
                </div>

                {/* Quick Detailing Filter Chips */}
                <div className="flex flex-wrap gap-1.5">
                  {['wax', 'ceramic', 'foam', 'polish', 'cleaner', 'microfiber'].map((kw) => (
                    <button
                      key={kw}
                      type="button"
                      onClick={() => {
                        setProductQuery(kw);
                        loadDetailingProducts(kw);
                      }}
                      className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-50 hover:bg-[#FFF0F3] text-slate-600 hover:text-[#C2002F] border border-slate-200 transition-colors capitalize"
                    >
                      {kw}
                    </button>
                  ))}
                  {productQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setProductQuery('');
                        loadDetailingProducts('');
                      }}
                      className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 hover:text-slate-900"
                    >
                      Show All
                    </button>
                  )}
                </div>

                <div className="max-h-52 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
                  {loadingProducts ? (
                    <div className="col-span-full text-xs text-slate-400 py-8 text-center">
                      Loading detailing catalog...
                    </div>
                  ) : catalogProducts.length === 0 ? (
                    <div className="col-span-full text-xs text-slate-400 py-8 text-center">
                      No matching products found. Try clearing your search filter.
                    </div>
                  ) : (
                    catalogProducts.map((prod) => {
                      const thumb = resolveProdImg(prod);
                      return (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => onSelectProduct(prod)}
                          className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200/80 hover:border-[#FF003E]/50 hover:bg-[#FFF0F3]/40 text-left transition-all"
                        >
                          <div className="relative w-11 h-11 rounded-lg bg-slate-50 border border-slate-200/70 overflow-hidden shrink-0 flex items-center justify-center">
                            {thumb ? (
                              <SafeImage
                                images={[{ image_path: thumb }]}
                                alt={prod.title}
                                fill
                                sizes="44px"
                                className="object-contain p-0.5"
                                fallback="/images/placeholders/612x612.png"
                              />
                            ) : (
                              <ImageIcon className="w-4 h-4 text-slate-300" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-slate-800 truncate">
                              {prod.title}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Rs.{' '}
                              {Math.round(
                                Number(prod.sale_price || prod.price || 0)
                              ).toLocaleString()}
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>

          {/* STEP 2: Detailing Category & Specific Process */}
          <div className="bg-white/95 rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#C2002F]" />
              2. Detailing Category &amp; Process Preset
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {presets.categories.map((cat) => {
                const active = cat.key === categoryKey;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => handleCategoryChange(cat.key)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      active
                        ? 'bg-[#FFF0F3] border-[#FF003E] text-[#C2002F] shadow-2xs'
                        : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-white'
                    }`}
                  >
                    <div className="text-xs font-bold">{cat.label}</div>
                    <div className="text-[11px] opacity-75 mt-0.5 line-clamp-1">
                      {cat.short_desc}
                    </div>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                Select Specific Detailing Process ({selectedCategory.services.length} options)
              </label>
              <div className="flex flex-wrap gap-2">
                {selectedCategory.services.map((svc) => {
                  const active = svc.key === selectedService.key;
                  return (
                    <button
                      key={svc.key}
                      type="button"
                      onClick={() => {
                        setServiceKey(svc.key);
                        setSegment1Prompt('');
                        setSegment2Prompt('');
                      }}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-[#FF003E]/50'
                      }`}
                    >
                      {svc.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* STEP 3: Sri Lankan Context, Hands-Only & Platform Format */}
          <div className="bg-white/95 rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#C2002F]" />
              3. Sri Lankan Context &amp; Shorts / TikTok / Reels Settings
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#C2002F]" />
                  Sri Lankan Environment
                </label>
                <select
                  value={sriLankaSetting}
                  onChange={(e) => setSriLankaSetting(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:border-[#FF003E] outline-none"
                >
                  {presets.settings.map((st) => (
                    <option key={st.key} value={st.key}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1 flex items-center gap-1">
                  <Hand className="w-3 h-3 text-[#C2002F]" />
                  Hands-Only Style (No Face/Person)
                </label>
                <select
                  value={handStyle}
                  onChange={(e) => setHandStyle(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:border-[#FF003E] outline-none"
                >
                  {presets.hand_styles.map((hs) => (
                    <option key={hs.key} value={hs.key}>
                      {hs.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Sri Lankan Vehicle */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Vehicle Featured in Video{' '}
                {categoryKey === 'interior_detailing' && (
                  <span className="text-[#C2002F]">(Auto Right-Hand Drive)</span>
                )}
              </label>
              <input
                type="text"
                value={targetVehicle}
                onChange={(e) => setTargetVehicle(e.target.value)}
                placeholder="e.g. Pearl White Toyota Aqua NHP10"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:border-[#FF003E] outline-none"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {SRI_LANKA_VEHICLE_CHIPS.slice(0, 6).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setTargetVehicle(v)}
                    className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-colors ${
                      targetVehicle === v
                        ? 'bg-[#FFF0F3] text-[#C2002F] border-[#FF003E]/40'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            {/* Duration (20–25s) & Resolution */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Video Length (20–25s Strict)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {presets.durations.map((sec) => {
                    const active = durationSeconds === sec;
                    return (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setDurationSeconds(sec)}
                        className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                          active
                            ? 'bg-[#ff003eeb] text-white border-[#ff003eeb]'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {sec}s
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Vertical Output Quality (9:16)
                </label>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as '720p' | '1080p')}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:border-[#FF003E] outline-none"
                >
                  {presets.resolutions.map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Clean video toggle & extra notes */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <div>
                <div className="text-xs font-bold text-slate-800">
                  Keep Video 100% Clean (No Baked-in Text)
                </div>
                <div className="text-[11px] text-slate-500">
                  Recommended so you can add native TikTok, Reels &amp; Shorts captions cleanly.
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                <input
                  type="checkbox"
                  checked={!includeTextOverlay}
                  onChange={(e) => setIncludeTextOverlay(!e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-slate-300 rounded-full peer peer-checked:bg-[#ff003eeb] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-5" />
              </label>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Extra Visual Direction (Optional)
              </label>
              <textarea
                rows={2}
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="e.g. Dark metallic blue paint, emphasize thick clinging foam and tight water beading..."
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:border-[#FF003E] outline-none"
              />
            </div>

            {/* Collapsible Prompt Inspector */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  if (!showPromptEditor && !segment1Prompt) {
                    handlePreviewPrompts();
                  } else {
                    setShowPromptEditor((prev) => !prev);
                  }
                }}
                className="w-full px-4 py-2.5 bg-slate-50 hover:bg-slate-100 flex items-center justify-between text-xs font-bold text-slate-700 transition-colors"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-[#C2002F]" />
                  {loadingPrompt
                    ? 'Building 2-segment AI prompt...'
                    : 'Preview / Customize AI Video Prompts (Segment 1 + Extension)'}
                </span>
                {showPromptEditor ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showPromptEditor && (
                <div className="p-4 space-y-3 bg-white border-t border-slate-200">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handlePreviewPrompts}
                      disabled={loadingPrompt}
                      className="text-[11px] font-bold text-[#C2002F] hover:underline inline-flex items-center gap-1"
                    >
                      <RefreshCw className={`w-3 h-3 ${loadingPrompt ? 'animate-spin' : ''}`} />
                      Regenerate from current selections
                    </button>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Segment 1 — Base Clip (0–15s, 9:16 Vertical + Product Reference)
                    </label>
                    <textarea
                      rows={4}
                      value={segment1Prompt}
                      onChange={(e) => setSegment1Prompt(e.target.value)}
                      className="w-full p-2.5 text-xs rounded-lg border border-slate-200 focus:border-[#FF003E] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Segment 2 — Extension (+{durationSeconds - 15}s Reveal &amp; Product Hero
                      Shot)
                    </label>
                    <textarea
                      rows={3}
                      value={segment2Prompt}
                      onChange={(e) => setSegment2Prompt(e.target.value)}
                      className="w-full p-2.5 text-xs rounded-lg border border-slate-200 focus:border-[#FF003E] outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleGenerateVideo}
              disabled={submitting}
              className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-[#ff003eeb] to-[#C2002F] hover:from-[#C2002F] hover:to-[#990025] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-[#FF003E]/25 transition-all"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Starting AI Video Render...
                </>
              ) : (
                <>
                  <Video className="w-4 h-4" />
                  Generate {durationSeconds}s Vertical Video (Shorts / TikTok / Reels)
                </>
              )}
            </button>
            <p className="text-[11px] text-slate-500 text-center">
              Uses your active Gemini API key from{' '}
              <Link href="/admin/integrations" className="text-[#C2002F] font-semibold hover:underline">
                Integrations &amp; Keys
              </Link>{' '}
              with <span className="font-mono">gemini-omni-1.2-flash</span>. Renders run in the
              background (~2–4 min).
            </p>
          </div>
        </div>

        {/* RIGHT COLUMN: Vertical 9:16 Player & Recent Renders */}
        <div className="xl:col-span-5 space-y-5">
          {/* Active Video Preview Card */}
          <div className="bg-white/95 rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#C2002F]" />
                9:16 Short-Form Preview
              </h3>
              {activeJob?.status === 'COMPLETED' && (
                <button
                  type="button"
                  onClick={() => setShowSafeZones((prev) => !prev)}
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition-colors ${
                    showSafeZones
                      ? 'bg-[#FFF0F3] text-[#C2002F] border-[#FF003E]/40'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  {showSafeZones ? 'Hide' : 'Show'} UI Safe Zone
                </button>
              )}
            </div>

            {!activeJob ? (
              <div className="aspect-[9/16] max-h-[500px] mx-auto rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
                <Film className="w-10 h-10 text-slate-300 mb-3" />
                <div className="text-sm font-bold text-slate-700">No AI videos rendered yet</div>
                <p className="text-xs text-slate-500 mt-1 max-w-[230px]">
                  Pick a detailing product, choose one of the 5 detailing workflows, and click
                  Generate to create a 20–25s vertical MP4.
                </p>
              </div>
            ) : ACTIVE_STATUSES.has(activeJob.status) ? (
              <div className="aspect-[9/16] max-h-[500px] mx-auto rounded-2xl bg-slate-900 text-white p-6 flex flex-col items-center justify-center text-center space-y-4 relative overflow-hidden">
                <div className="w-14 h-14 rounded-2xl bg-[#FF003E]/20 border border-[#FF003E]/40 flex items-center justify-center">
                  <Loader2 className="w-7 h-7 text-[#FF003E] animate-spin" />
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#FF4D77]">
                    {activeJob.status.replace(/_/g, ' ')} • {activeJob.progress_percent}%
                  </div>
                  <h4 className="text-sm font-bold mt-1 line-clamp-2">{activeJob.title}</h4>
                  <p className="text-xs text-slate-300 mt-1.5">{activeJob.progress_stage}</p>
                </div>
                <div className="w-full max-w-[220px] h-2 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#FF003E] to-orange-400 transition-all duration-500"
                    style={{ width: `${Math.max(8, activeJob.progress_percent)}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-400">
                  Auto-refreshing every 4s • {activeJob.duration_seconds}s {activeJob.resolution}{' '}
                  9:16
                </p>
              </div>
            ) : activeJob.status === 'FAILED' ? (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 space-y-3">
                <div className="flex items-start gap-2.5 text-rose-800">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold">{activeJob.title}</div>
                    <p className="text-xs text-rose-700 mt-1 break-words">
                      {activeJob.error_message || 'Video generation failed.'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleRetryJob(activeJob)}
                    className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Retry Render
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteJob(activeJob)}
                    className="px-3 py-2 rounded-xl bg-white border border-rose-200 text-rose-700 text-xs font-bold"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                {/* 9:16 Vertical Video Player */}
                <div className="relative aspect-[9/16] max-h-[520px] mx-auto rounded-2xl overflow-hidden bg-black shadow-lg border border-slate-200">
                  <video
                    key={activeJob.video_url}
                    src={activeJob.video_url}
                    controls
                    playsInline
                    loop
                    className="w-full h-full object-contain bg-black"
                  />
                  {showSafeZones && (
                    <div className="pointer-events-none absolute inset-0">
                      <div className="absolute top-0 inset-x-0 h-[12%] bg-red-500/20 border-b border-dashed border-red-400 flex items-center justify-center text-[10px] font-bold text-white">
                        Top Bar Area
                      </div>
                      <div className="absolute right-0 top-[40%] bottom-[22%] w-[18%] bg-red-500/20 border-l border-dashed border-red-400 flex items-center justify-center text-[9px] font-bold text-white text-center px-1">
                        Like / Share UI
                      </div>
                      <div className="absolute bottom-0 inset-x-0 h-[22%] bg-red-500/20 border-t border-dashed border-red-400 flex items-center justify-center text-[10px] font-bold text-white">
                        Captions &amp; CTA Overlay Zone
                      </div>
                    </div>
                  )}
                </div>

                <div className="text-center">
                  <div className="text-sm font-bold text-slate-900">{activeJob.title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {activeJob.duration_seconds}s • {activeJob.resolution} • 9:16 MP4
                    {activeJob.file_size_bytes ? ` • ${formatBytes(activeJob.file_size_bytes)}` : ''}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <a
                    href={activeJob.video_url}
                    download={`logivis-reel-${activeJob.service_key}.mp4`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download MP4
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(`vid-${activeJob.id}`, activeJob.video_url, 'Copied MP4 URL!')
                    }
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    {copiedKey === `vid-${activeJob.id}` ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    Copy URL
                  </button>
                  {onGenerateCaptionForVideo && (
                    <button
                      type="button"
                      onClick={() =>
                        onGenerateCaptionForVideo({
                          product: selectedProduct,
                          serviceLabel: selectedService.label,
                          targetVehicle: activeJob.target_vehicle || targetVehicle,
                        })
                      }
                      className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Write Shorts/TikTok Caption
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Recent Generated Videos Library */}
          <div className="bg-white/95 rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#C2002F]" />
                Recent AI Video Renders ({jobs.length})
              </h3>
              <button
                type="button"
                onClick={() => loadJobs(false)}
                className="text-xs font-semibold text-slate-500 hover:text-[#C2002F] inline-flex items-center gap-1"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingJobs ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            {loadingJobs && jobs.length === 0 ? (
              <div className="space-y-2">
                {[0, 1].map((i) => (
                  <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : jobs.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">
                Your generated detailing videos will appear here.
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {jobs.map((job) => {
                  const isSelected = activeJob?.id === job.id;
                  const isRunning = ACTIVE_STATUSES.has(job.status);
                  return (
                    <div
                      key={job.id}
                      onClick={() => setActiveJobId(job.id)}
                      className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-3 ${
                        isSelected
                          ? 'bg-[#FFF0F3]/60 border-[#FF003E]/50'
                          : 'bg-slate-50/70 border-slate-200/80 hover:bg-white'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          {job.status === 'COMPLETED' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : job.status === 'FAILED' ? (
                            <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                          ) : (
                            <Loader2 className="w-3.5 h-3.5 text-[#C2002F] animate-spin shrink-0" />
                          )}
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {job.title}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                          <span>
                            {job.duration_seconds}s • {job.resolution}
                          </span>
                          <span>•</span>
                          <span>
                            {isRunning
                              ? `${job.progress_percent}% ${job.status.toLowerCase().replace(/_/g, ' ')}`
                              : job.status}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteJob(job);
                        }}
                        title="Delete video"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
