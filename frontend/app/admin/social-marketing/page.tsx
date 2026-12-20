'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  Film,
  Hash,
  Image as ImageIcon,
  Layers,
  Link2,
  Megaphone,
  MessageCircle,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { fetchProducts } from '@/services/apiProducts';
import { fetchPromotionRules, PromotionRuleRecord } from '@/services/apiAiEngine';
import { fetchSiteSettings } from '@/services/apiSiteSettings';
import {
  CAMPAIGN_GOAL_OPTIONS,
  CAMPAIGN_TONE_OPTIONS,
  CampaignGoal,
  CampaignStatus,
  CampaignTone,
  SRI_LANKA_VEHICLE_CHIPS,
  SocialCampaignRecord,
  SocialCopyBundle,
  SocialPlatform,
  createSocialCampaign,
  deleteSocialCampaign,
  duplicateSocialCampaign,
  fetchSocialCampaigns,
  formatFullPlatformPost,
  generateLocalFallbackKit,
  generateSocialKit,
  markSocialCampaignPublished,
  updateSocialCampaign,
} from '@/services/apiSocialMarketing';
import { normalizeImageUrl } from '@/utils/imageUtils';
import { getPublicImageUrl } from '@/helpers/media';
import SafeImage from '@/components/UI/SafeImage';
import { LOGIVIS_BRAND } from '@/config/brand';
import type { Product } from '@/types/types';
import SocialCardCanvas from '@/components/Admin/SocialMarketing/SocialCardCanvas';
import CampaignQueue from '@/components/Admin/SocialMarketing/CampaignQueue';
import UtmAndHashtagTools from '@/components/Admin/SocialMarketing/UtmAndHashtagTools';
import AiShortVideoStudio from '@/components/Admin/SocialMarketing/AiShortVideoStudio';
import { extractApiError, publishMetaSocialPost } from '@/services/apiIntegrations';

type StudioTab = 'studio' | 'video' | 'graphics' | 'queue' | 'tools';

const PLATFORM_TABS: Array<{
  id: SocialPlatform;
  label: string;
  maxChars: number;
  badgeClass: string;
}> = [
  { id: 'facebook', label: 'Facebook', maxChars: 2000, badgeClass: 'bg-blue-600 text-white' },
  { id: 'instagram', label: 'Instagram', maxChars: 2200, badgeClass: 'bg-gradient-to-r from-pink-500 to-purple-600 text-white' },
  { id: 'tiktok', label: 'TikTok', maxChars: 400, badgeClass: 'bg-slate-900 text-white' },
  { id: 'whatsapp', label: 'WhatsApp', maxChars: 1024, badgeClass: 'bg-emerald-600 text-white' },
];

const EMPTY_COPY: SocialCopyBundle = {
  facebook: { caption: '', cta: '', hashtags: [] },
  instagram: { caption: '', cta: '', hashtags: [], carousel_slides: [] },
  tiktok: { hook: '', caption: '', script_beats: [], hashtags: [] },
  whatsapp: { message: '' },
};

function resolveProductImage(product: Product | null): string {
  if (!product) return '';
  const rawPath =
    (product.images && product.images.length > 0 && product.images[0]?.image_path) ||
    product.featured_image ||
    '';
  if (!rawPath) return '';
  return getPublicImageUrl('products', product.id, rawPath) || normalizeImageUrl(rawPath);
}

export default function AdminSocialMarketingPage() {
  const [activeTab, setActiveTab] = useState<StudioTab>('studio');
  const [activePlatform, setActivePlatform] = useState<SocialPlatform>('facebook');

  // Catalog & promo context
  const [products, setProducts] = useState<Product[]>([]);
  const [productQuery, setProductQuery] = useState('');
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [promoRules, setPromoRules] = useState<PromotionRuleRecord[]>([]);
  const [brandSocials, setBrandSocials] = useState<Record<string, string>>({});

  // Campaign generator controls
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [campaignTitle, setCampaignTitle] = useState('');
  const [campaignGoal, setCampaignGoal] = useState<CampaignGoal>('PRODUCT_SPOTLIGHT');
  const [tone, setTone] = useState<CampaignTone>('TECHNICAL_TRUSTED');
  const [language, setLanguage] = useState<'en' | 'en_si'>('en');
  const [targetVehicle, setTargetVehicle] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [customBrief, setCustomBrief] = useState('');
  const [selectedPlatforms, setSelectedPlatforms] = useState<SocialPlatform[]>([
    'facebook',
    'instagram',
    'tiktok',
    'whatsapp',
  ]);
  const [scheduledFor, setScheduledFor] = useState('');
  const [notes, setNotes] = useState('');

  // Generated kit state
  const [copyBundle, setCopyBundle] = useState<SocialCopyBundle>(EMPTY_COPY);
  const [utmUrl, setUtmUrl] = useState(`${LOGIVIS_BRAND.domain}/shop`);
  const [campaignImageUrl, setCampaignImageUrl] = useState('');
  const [creativeHeadline, setCreativeHeadline] = useState('100% Genuine Auto Parts — Sri Lanka');
  const [creativeBadge, setCreativeBadge] = useState('100% GENUINE OEM');
  const [modelUsed, setModelUsed] = useState<string>('');
  const [hasGenerated, setHasGenerated] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newTagInput, setNewTagInput] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Saved campaigns queue
  const [campaigns, setCampaigns] = useState<SocialCampaignRecord[]>([]);
  const [loadingCampaigns, setLoadingCampaigns] = useState(true);
  const [queueStatusFilter, setQueueStatusFilter] = useState<CampaignStatus | 'ALL'>('ALL');
  const [queueSearch, setQueueSearch] = useState('');

  const loadProducts = useCallback(async (query = '') => {
    try {
      setLoadingProducts(true);
      const filters = query.trim() ? [{ type: 'query', name: query.trim() }] : [];
      const res: any = await fetchProducts('created_at', 1, 24, filters);
      const list: Product[] = Array.isArray(res) ? res : res?.results || [];
      setProducts(list);
    } catch (err) {
      console.error('Failed to load catalog products:', err);
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const loadCampaigns = useCallback(async () => {
    try {
      setLoadingCampaigns(true);
      const list = await fetchSocialCampaigns({
        status: queueStatusFilter,
        search: queueSearch.trim() || undefined,
      });
      setCampaigns(list);
    } catch {
      // Backend table may not be migrated yet in a preview environment; keep existing state
    } finally {
      setLoadingCampaigns(false);
    }
  }, [queueStatusFilter, queueSearch]);

  useEffect(() => {
    loadProducts('');
    fetchPromotionRules()
      .then((rules) => setPromoRules(rules.filter((r) => r.is_active && r.promo_code)))
      .catch(() => setPromoRules([]));
    fetchSiteSettings()
      .then((s) => {
        if (s?.social_links && typeof s.social_links === 'object') {
          setBrandSocials(s.social_links as Record<string, string>);
        }
      })
      .catch(() => {});
  }, [loadProducts]);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  const handleSelectProduct = (product: Product | null) => {
    setSelectedProduct(product);
    if (product) {
      setCampaignImageUrl(resolveProductImage(product));
      setCreativeHeadline(product.title.slice(0, 70));
      if (!campaignTitle) {
        setCampaignTitle(`${product.title} — Social Promo`);
      }
      if (product.compatible_vehicles_detail && product.compatible_vehicles_detail.length > 0) {
        const vehicleNames = product.compatible_vehicles_detail
          .slice(0, 2)
          .map((v) => [v.grandparent_name, v.parent_name, v.name].filter(Boolean).join(' '))
          .join(', ');
        if (vehicleNames) setTargetVehicle(vehicleNames);
      } else if (product.full_model_name) {
        setTargetVehicle(product.full_model_name);
      }
    } else {
      setCampaignImageUrl('');
    }
  };

  const togglePlatform = (platform: SocialPlatform) => {
    setSelectedPlatforms((prev) => {
      if (prev.includes(platform)) {
        if (prev.length === 1) return prev;
        return prev.filter((p) => p !== platform);
      }
      return [...prev, platform];
    });
  };

  const handleGenerate = async () => {
    setGenerating(true);
    const requestPayload = {
      product_id: selectedProduct?.id ?? null,
      product_slug: selectedProduct?.slug ?? '',
      product_sku: selectedProduct?.sku ?? '',
      campaign_goal: campaignGoal,
      tone,
      platforms: selectedPlatforms,
      target_vehicle: targetVehicle.trim(),
      promo_code: promoCode.trim().toUpperCase(),
      custom_brief: customBrief.trim(),
      language,
    };

    try {
      const kit = await generateSocialKit(requestPayload);
      setCopyBundle(kit.generated_copy);
      setCampaignTitle(kit.campaign_title);
      setUtmUrl(kit.utm_url);
      setCreativeHeadline(kit.creative_headline || selectedProduct?.title || campaignTitle);
      setCreativeBadge(kit.creative_badge || '100% GENUINE OEM');
      setModelUsed(kit.model_used || 'gemini-4-hydrogen');
      setHasGenerated(true);
      toast.success(
        kit.fallback_mode
          ? 'Generated Logivis social kit using catalog template (configure a Gemini key in AI Engine for custom AI copy).'
          : `Multi-platform social kit generated with ${kit.model_used}!`
      );
    } catch {
      const localKit = generateLocalFallbackKit(selectedProduct, requestPayload);
      setCopyBundle(localKit.generated_copy);
      setCampaignTitle(localKit.campaign_title);
      setUtmUrl(localKit.utm_url);
      setCreativeHeadline(localKit.creative_headline);
      setCreativeBadge(localKit.creative_badge);
      setModelUsed(localKit.model_used);
      setHasGenerated(true);
      toast.info('Generated multi-platform social kit using Logivis local template.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveCampaign = async (status: CampaignStatus) => {
    const titleToSave =
      campaignTitle.trim() ||
      (selectedProduct ? `${selectedProduct.title} Campaign` : 'Logivis Social Campaign');

    if (status === 'SCHEDULED' && !scheduledFor) {
      toast.warning('Pick a schedule date & time before scheduling this campaign.');
      return;
    }

    setSaving(true);
    const payload: Partial<SocialCampaignRecord> = {
      title: titleToSave,
      product: selectedProduct?.id ?? null,
      campaign_goal: campaignGoal,
      tone,
      target_vehicle: targetVehicle.trim(),
      promo_code: promoCode.trim().toUpperCase(),
      utm_url: utmUrl,
      image_url: resolveProductImage(selectedProduct) || campaignImageUrl,
      platforms: selectedPlatforms,
      generated_copy: copyBundle,
      status,
      scheduled_for: scheduledFor ? new Date(scheduledFor).toISOString() : null,
      model_used: modelUsed,
      notes,
    };

    try {
      let saved: SocialCampaignRecord;
      if (campaignId) {
        saved = await updateSocialCampaign(campaignId, payload);
        toast.success(`Updated campaign "${saved.title}" (${saved.status}).`);
      } else {
        saved = await createSocialCampaign(payload);
        setCampaignId(saved.id);
        toast.success(`Saved "${saved.title}" to Campaign Queue (${saved.status}).`);
      }
      await loadCampaigns();
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          'Could not persist campaign to backend database. Copy or export your generated posts directly.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async (key: string, text: string, successLabel = 'Copied to clipboard!') => {
    if (!text.trim()) {
      toast.warning('Generate or write copy first.');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(successLabel);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      toast.error('Clipboard access denied by browser.');
    }
  };

  const handleExportJson = () => {
    const exportObj = {
      brand: LOGIVIS_BRAND.name,
      campaign_title: campaignTitle,
      campaign_goal: campaignGoal,
      target_vehicle: targetVehicle,
      promo_code: promoCode,
      utm_url: utmUrl,
      platforms: selectedPlatforms,
      generated_copy: copyBundle,
      exported_at: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `logivis-social-kit-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported social campaign kit JSON.');
  };

  const handleInsertHashtags = (tags: string[]) => {
    if (activePlatform === 'whatsapp') {
      setActivePlatform('instagram');
    }
    const targetPlatform = activePlatform === 'whatsapp' ? 'instagram' : activePlatform;
    setCopyBundle((prev) => {
      const existing = prev[targetPlatform].hashtags || [];
      const merged = Array.from(new Set([...existing, ...tags])).slice(0, 20);
      return {
        ...prev,
        [targetPlatform]: {
          ...prev[targetPlatform],
          hashtags: merged,
        },
      };
    });
    setHasGenerated(true);
    setActiveTab('studio');
    toast.success(`Added ${tags.length} hashtags to ${targetPlatform} post.`);
  };

  const handleAddCustomTag = () => {
    const raw = newTagInput.trim();
    if (!raw || activePlatform === 'whatsapp') return;
    const tag = raw.startsWith('#') ? raw.replace(/\s+/g, '') : `#${raw.replace(/\s+/g, '')}`;
    setCopyBundle((prev) => {
      const current = prev[activePlatform].hashtags || [];
      if (current.includes(tag)) return prev;
      return {
        ...prev,
        [activePlatform]: {
          ...prev[activePlatform],
          hashtags: [...current, tag],
        },
      };
    });
    setNewTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    if (activePlatform === 'whatsapp') return;
    setCopyBundle((prev) => ({
      ...prev,
      [activePlatform]: {
        ...prev[activePlatform],
        hashtags: (prev[activePlatform].hashtags || []).filter((t) => t !== tagToRemove),
      },
    }));
  };

  const handleLoadCampaignIntoStudio = (campaign: SocialCampaignRecord) => {
    setCampaignId(campaign.id);
    setCampaignTitle(campaign.title);
    setCampaignGoal(campaign.campaign_goal);
    setTone(campaign.tone);
    setTargetVehicle(campaign.target_vehicle || '');
    setPromoCode(campaign.promo_code || '');
    setUtmUrl(campaign.utm_url || `${LOGIVIS_BRAND.domain}/shop`);
    setSelectedPlatforms(
      campaign.platforms?.length ? campaign.platforms : ['facebook', 'instagram', 'tiktok', 'whatsapp']
    );
    setCopyBundle({
      facebook: campaign.generated_copy?.facebook || EMPTY_COPY.facebook,
      instagram: campaign.generated_copy?.instagram || EMPTY_COPY.instagram,
      tiktok: campaign.generated_copy?.tiktok || EMPTY_COPY.tiktok,
      whatsapp: campaign.generated_copy?.whatsapp || EMPTY_COPY.whatsapp,
    });
    setScheduledFor(
      campaign.scheduled_for ? new Date(campaign.scheduled_for).toISOString().slice(0, 16) : ''
    );
    setNotes(campaign.notes || '');
    setModelUsed(campaign.model_used || '');
    setCampaignImageUrl(campaign.image_url || '');
    setCreativeHeadline(campaign.product_detail?.title || campaign.title);
    setHasGenerated(true);
    setActiveTab('studio');
    toast.info(`Loaded "${campaign.title}" into Studio.`);
  };

  const handleCopyCampaignPack = (campaign: SocialCampaignRecord) => {
    const sections = (['facebook', 'instagram', 'tiktok', 'whatsapp'] as SocialPlatform[]).map(
      (p) => `=== ${p.toUpperCase()} ===\n${formatFullPlatformPost(p, campaign.generated_copy, campaign.utm_url)}`
    );
    handleCopy(`pack-${campaign.id}`, sections.join('\n\n'), 'Copied full 4-platform campaign pack!');
  };

  const [publishingMeta, setPublishingMeta] = useState<'facebook' | 'instagram' | null>(null);

  const handlePublishMeta = async (target: 'facebook' | 'instagram') => {
    const message = formatFullPlatformPost(target, copyBundle, utmUrl);
    if (!message.trim()) {
      toast.error(`Generate or type a ${target} caption first.`);
      return;
    }
    try {
      setPublishingMeta(target);
      const res = await publishMetaSocialPost({
        target,
        message,
        image_url: campaignImageUrl || undefined,
        link: utmUrl || undefined,
        scheduled_for: target === 'facebook' && scheduledFor ? scheduledFor : undefined,
        campaign_id: campaignId || undefined,
      });
      const postId = res.results?.[target]?.post_id || 'OK';
      toast.success(
        `Published to ${target === 'facebook' ? 'Facebook Page' : 'Instagram'}! Post ID: ${postId}`,
      );
      await loadCampaigns();
    } catch (err) {
      toast.error(extractApiError(err, `Failed to publish to ${target}. Check Meta Graph keys in Integrations & Keys.`));
    } finally {
      setPublishingMeta(null);
    }
  };

  const handleMarkPublished = async (campaign: SocialCampaignRecord) => {
    try {
      await markSocialCampaignPublished(campaign.id);
      toast.success(`Marked "${campaign.title}" as published!`);
      await loadCampaigns();
    } catch {
      toast.error('Failed to update campaign status.');
    }
  };

  const handleDuplicate = async (campaign: SocialCampaignRecord) => {
    try {
      await duplicateSocialCampaign(campaign.id);
      toast.success('Duplicated campaign as a new Draft.');
      await loadCampaigns();
    } catch {
      toast.error('Failed to duplicate campaign.');
    }
  };

  const handleDelete = async (campaign: SocialCampaignRecord) => {
    if (!window.confirm(`Delete campaign "${campaign.title}"?`)) return;
    try {
      await deleteSocialCampaign(campaign.id);
      if (campaignId === campaign.id) setCampaignId(null);
      toast.success('Campaign deleted.');
      await loadCampaigns();
    } catch {
      toast.error('Failed to delete campaign.');
    }
  };

  const resetNewCampaign = () => {
    setCampaignId(null);
    setCampaignTitle('');
    setCustomBrief('');
    setScheduledFor('');
    setNotes('');
    setCampaignImageUrl('');
    setCopyBundle(EMPTY_COPY);
    setHasGenerated(false);
    setModelUsed('');
    toast.info('Started a fresh campaign draft.');
  };

  const queueStats = useMemo(() => {
    return {
      total: campaigns.length,
      drafts: campaigns.filter((c) => c.status === 'DRAFT').length,
      scheduled: campaigns.filter((c) => c.status === 'SCHEDULED').length,
      published: campaigns.filter((c) => c.status === 'PUBLISHED').length,
    };
  }, [campaigns]);

  const activePlatformMeta = PLATFORM_TABS.find((p) => p.id === activePlatform) || PLATFORM_TABS[0];
  const activePostText = formatFullPlatformPost(activePlatform, copyBundle, utmUrl);
  const currentCharCount =
    activePlatform === 'whatsapp'
      ? copyBundle.whatsapp.message.length
      : copyBundle[activePlatform].caption.length;

  const selectedPrice = selectedProduct ? Number(selectedProduct.price || 0) : null;
  const selectedSale =
    selectedProduct?.sale_price && Number(selectedProduct.sale_price) > 0
      ? Number(selectedProduct.sale_price)
      : null;
  const displayEffectivePrice =
    selectedSale && selectedPrice && selectedSale < selectedPrice ? selectedSale : selectedPrice;
  const displayComparePrice =
    selectedSale && selectedPrice && selectedSale < selectedPrice ? selectedPrice : null;

  return (
    <div className="min-h-screen pb-16 space-y-6">
      {/* Studio Header */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white/80 backdrop-blur-2xl border border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-[#FF003E]/10 blur-3xl rounded-full pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#FF003E] to-orange-500 text-white flex items-center justify-center shadow-md shadow-[#FF003E]/20 shrink-0">
              <Megaphone className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-[#C2002F] to-orange-500 bg-clip-text text-transparent">
                Social Media Marketing Studio
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                Generate Logivis Automotive posts for Facebook, Instagram, TikTok & WhatsApp, export
                branded promo cards, build UTM links, and schedule campaigns.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-3 px-4 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
              <span>
                <strong className="text-slate-900">{queueStats.drafts}</strong> Drafts
              </span>
              <span className="h-3 w-px bg-slate-300" />
              <span>
                <strong className="text-blue-700">{queueStats.scheduled}</strong> Scheduled
              </span>
              <span className="h-3 w-px bg-slate-300" />
              <span>
                <strong className="text-emerald-700">{queueStats.published}</strong> Published
              </span>
            </div>
            {campaignId && (
              <button
                type="button"
                onClick={resetNewCampaign}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-4 h-4" />
                New Draft
              </button>
            )}
          </div>
        </div>

        {/* Workspace Navigation Tabs */}
        <div className="relative z-10 flex flex-wrap items-center gap-2 mt-6 pt-4 border-t border-slate-200/70">
          {[
            { id: 'studio' as StudioTab, label: 'AI Post Studio', icon: Sparkles },
            { id: 'video' as StudioTab, label: 'AI Short Video (9:16)', icon: Film },
            { id: 'graphics' as StudioTab, label: 'Promo Card Graphic', icon: ImageIcon },
            {
              id: 'queue' as StudioTab,
              label: `Campaign Queue (${queueStats.total})`,
              icon: Calendar,
            },
            { id: 'tools' as StudioTab, label: 'UTM & Hashtag Lab', icon: Link2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-all ${
                  active
                    ? 'bg-[#ff003eeb] text-white shadow-sm'
                    : 'bg-white/80 text-slate-600 hover:text-slate-900 hover:bg-white border border-slate-200/80'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: AI POST STUDIO */}
      {activeTab === 'studio' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left Column: Campaign Brief & Product Picker */}
          <div className="xl:col-span-5 space-y-5">
            {/* Catalog Product Selector */}
            <div className="bg-white/95 rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Tag className="w-4 h-4 text-[#C2002F]" />
                  1. Pick a Store Product (Optional)
                </h2>
                {selectedProduct && (
                  <button
                    type="button"
                    onClick={() => handleSelectProduct(null)}
                    className="text-xs font-semibold text-slate-500 hover:text-[#C2002F] inline-flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" />
                    Clear
                  </button>
                )}
              </div>

              {selectedProduct ? (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-[#FFF0F3]/60 border border-[#FF003E]/25">
                  <div className="relative w-14 h-14 rounded-lg bg-white border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                    {resolveProductImage(selectedProduct) ? (
                      <SafeImage
                        images={[{ image_path: resolveProductImage(selectedProduct) }]}
                        alt={selectedProduct.title}
                        fill
                        sizes="56px"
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
                    <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs">
                      <span className="font-bold text-[#C2002F]">
                        Rs. {Math.round(displayEffectivePrice || 0).toLocaleString()}
                      </span>
                      {displayComparePrice && (
                        <span className="line-through text-slate-400">
                          Rs. {Math.round(displayComparePrice).toLocaleString()}
                        </span>
                      )}
                      {selectedProduct.sku && (
                        <span className="font-mono text-[11px] text-slate-500">
                          SKU: {selectedProduct.sku}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={productQuery}
                        onChange={(e) => setProductQuery(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && loadProducts(productQuery)}
                        placeholder="Search brake pads, filters, wipers, oils..."
                        className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 focus:border-[#FF003E] outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => loadProducts(productQuery)}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
                    >
                      Search
                    </button>
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                    {loadingProducts ? (
                      <div className="text-xs text-slate-400 py-6 text-center">
                        Loading catalog products...
                      </div>
                    ) : products.length === 0 ? (
                      <div className="text-xs text-slate-400 py-6 text-center">
                        No products found — you can still generate a custom brand post below.
                      </div>
                    ) : (
                      products.map((prod) => {
                        const thumb = resolveProductImage(prod);
                        return (
                          <button
                            key={prod.id}
                            type="button"
                            onClick={() => handleSelectProduct(prod)}
                            className="w-full flex items-center gap-3 p-2 rounded-xl border border-slate-100 hover:border-[#FF003E]/40 hover:bg-[#FFF0F3]/40 text-left transition-all"
                          >
                            <div className="relative w-10 h-10 rounded-lg bg-slate-50 border border-slate-200/70 overflow-hidden shrink-0 flex items-center justify-center">
                              {thumb ? (
                                <SafeImage
                                  images={[{ image_path: thumb }]}
                                  alt={prod.title}
                                  fill
                                  sizes="40px"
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
                                Rs. {Math.round(Number(prod.sale_price || prod.price || 0)).toLocaleString()}
                                {prod.sku ? ` • ${prod.sku}` : ''}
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

            {/* Campaign Settings */}
            <div className="bg-white/95 rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#C2002F]" />
                2. Campaign Angle & Target Audience
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Campaign Goal
                  </label>
                  <select
                    value={campaignGoal}
                    onChange={(e) => setCampaignGoal(e.target.value as CampaignGoal)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:border-[#FF003E] outline-none"
                  >
                    {CAMPAIGN_GOAL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Brand Tone
                  </label>
                  <select
                    value={tone}
                    onChange={(e) => setTone(e.target.value as CampaignTone)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:border-[#FF003E] outline-none"
                  >
                    {CAMPAIGN_TONE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Target Vehicle + Quick Chips */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Target Vehicle / Chassis (Sri Lanka Fleet)
                </label>
                <input
                  type="text"
                  value={targetVehicle}
                  onChange={(e) => setTargetVehicle(e.target.value)}
                  placeholder="e.g. Toyota Aqua NHP10, Honda Vezel RU3"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:border-[#FF003E] outline-none"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {SRI_LANKA_VEHICLE_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setTargetVehicle(chip)}
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-colors ${
                        targetVehicle === chip
                          ? 'bg-[#FFF0F3] text-[#C2002F] border-[#FF003E]/40'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              {/* Promo Code & Language */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Promo Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    placeholder="e.g. CREW5, COMBO10"
                    className="w-full px-3.5 py-2 text-sm font-mono rounded-xl border border-slate-200 focus:border-[#FF003E] outline-none"
                  />
                  {promoRules.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {promoRules.slice(0, 4).map((rule) => (
                        <button
                          key={rule.id}
                          type="button"
                          onClick={() => setPromoCode(rule.promo_code)}
                          className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 hover:bg-[#FFF0F3] text-slate-700 hover:text-[#C2002F]"
                        >
                          {rule.promo_code}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Language Style
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setLanguage('en')}
                      className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition-all ${
                        language === 'en'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      English (LK)
                    </button>
                    <button
                      type="button"
                      onClick={() => setLanguage('en_si')}
                      className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition-all ${
                        language === 'en_si'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      EN + සිංහල
                    </button>
                  </div>
                </div>
              </div>

              {/* Platforms */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Target Channels
                </label>
                <div className="flex flex-wrap gap-2">
                  {PLATFORM_TABS.map((p) => {
                    const active = selectedPlatforms.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => togglePlatform(p.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                          active
                            ? 'bg-[#FFF0F3] text-[#C2002F] border-[#FF003E]/50'
                            : 'bg-slate-50 text-slate-500 border-slate-200'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Extra Brief */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Custom Offer / Campaign Notes
                </label>
                <textarea
                  rows={3}
                  value={customBrief}
                  onChange={(e) => setCustomBrief(e.target.value)}
                  placeholder="e.g. Mention monsoon rain visibility, weekend service bundle discount, or limited Japanese stock..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:border-[#FF003E] outline-none"
                />
              </div>

              <button
                type="button"
                onClick={handleGenerate}
                disabled={generating}
                className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-[#ff003eeb] to-[#C2002F] hover:from-[#C2002F] hover:to-[#990025] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-[#FF003E]/20 transition-all"
              >
                {generating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Generating 4-Platform Social Kit...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Generate Multi-Platform Campaign Kit
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right Column: Live Multi-Platform Editor, Preview & Save/Publish */}
          <div className="xl:col-span-7 space-y-5">
            <div className="bg-white/95 rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-5">
              {/* Top Bar: Campaign Title & Platform Switcher */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    value={campaignTitle}
                    onChange={(e) => setCampaignTitle(e.target.value)}
                    placeholder="Campaign Title (e.g. Monsoon Wiper Promo — Toyota Aqua)"
                    className="w-full text-base font-bold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-[#FF003E] outline-none pb-1"
                  />
                  {modelUsed && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 mt-1">
                      <Sparkles className="w-3 h-3 text-[#C2002F]" />
                      Engine: <span className="font-mono text-slate-700">{modelUsed}</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl shrink-0">
                  {PLATFORM_TABS.map((p) => {
                    const active = activePlatform === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setActivePlatform(p.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                          active
                            ? `${p.badgeClass} shadow-xs`
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {!hasGenerated && !copyBundle.facebook.caption ? (
                <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-10 text-center">
                  <Megaphone className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                  <h3 className="text-sm font-bold text-slate-800">
                    Ready to build your next Logivis campaign
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    Select a product (or type a custom brief), choose your target Sri Lankan
                    vehicle and goal, then click{' '}
                    <strong className="text-slate-700">Generate Multi-Platform Campaign Kit</strong>.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* TikTok 3-Second Hook */}
                  {activePlatform === 'tiktok' && (
                    <div className="rounded-xl bg-slate-900 text-white p-4 space-y-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#FF4D77]">
                        3-Second Video Hook (On-Screen / Voiceover)
                      </div>
                      <input
                        type="text"
                        value={copyBundle.tiktok.hook}
                        onChange={(e) =>
                          setCopyBundle((prev) => ({
                            ...prev,
                            tiktok: { ...prev.tiktok, hook: e.target.value },
                          }))
                        }
                        className="w-full bg-white/10 border border-white/15 rounded-lg px-3 py-2 text-sm font-semibold text-white outline-none focus:border-[#FF003E]"
                      />
                    </div>
                  )}

                  {/* Main Editable Caption / Message */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        {activePlatform === 'whatsapp'
                          ? 'WhatsApp Broadcast / Status Message'
                          : `${activePlatformMeta.label} Caption`}
                      </label>
                      <span
                        className={`text-[11px] font-mono font-semibold ${
                          currentCharCount > activePlatformMeta.maxChars
                            ? 'text-red-600'
                            : 'text-slate-500'
                        }`}
                      >
                        {currentCharCount} / {activePlatformMeta.maxChars} chars
                      </span>
                    </div>
                    <textarea
                      rows={activePlatform === 'tiktok' ? 5 : 8}
                      value={
                        activePlatform === 'whatsapp'
                          ? copyBundle.whatsapp.message
                          : copyBundle[activePlatform].caption
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        setCopyBundle((prev) => {
                          if (activePlatform === 'whatsapp') {
                            return { ...prev, whatsapp: { message: val } };
                          }
                          return {
                            ...prev,
                            [activePlatform]: {
                              ...prev[activePlatform],
                              caption: val,
                            },
                          };
                        });
                      }}
                      className="w-full p-3.5 text-sm leading-relaxed rounded-xl border border-slate-200 focus:border-[#FF003E] focus:ring-2 focus:ring-[#FF003E]/10 outline-none font-sans"
                    />
                  </div>

                  {/* Platform CTA (FB & IG) */}
                  {(activePlatform === 'facebook' || activePlatform === 'instagram') && (
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Call to Action (CTA)
                      </label>
                      <input
                        type="text"
                        value={copyBundle[activePlatform].cta}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCopyBundle((prev) => ({
                            ...prev,
                            [activePlatform]: { ...prev[activePlatform], cta: val },
                          }));
                        }}
                        className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:border-[#FF003E] outline-none"
                      />
                    </div>
                  )}

                  {/* Instagram Carousel Slides Outline */}
                  {activePlatform === 'instagram' &&
                    copyBundle.instagram.carousel_slides?.length > 0 && (
                      <div className="rounded-xl bg-gradient-to-br from-pink-50/70 to-purple-50/70 border border-pink-200/70 p-4 space-y-2">
                        <div className="text-xs font-bold text-pink-900 flex items-center gap-1.5">
                          <Layers className="w-4 h-4 text-pink-600" />
                          Instagram Carousel Slide Outline
                        </div>
                        <ul className="space-y-1.5">
                          {copyBundle.instagram.carousel_slides.map((slide, idx) => (
                            <li
                              key={idx}
                              className="text-xs text-slate-700 bg-white/90 rounded-lg px-3 py-2 border border-pink-100"
                            >
                              {slide}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                  {/* TikTok Short Video Beat Sheet */}
                  {activePlatform === 'tiktok' && copyBundle.tiktok.script_beats?.length > 0 && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                      <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-[#C2002F]" />
                        20-Second TikTok / Reel Shot List
                      </div>
                      <ul className="space-y-1.5">
                        {copyBundle.tiktok.script_beats.map((beat, idx) => (
                          <li
                            key={idx}
                            className="text-xs text-slate-700 bg-white rounded-lg px-3 py-2 border border-slate-200/80"
                          >
                            {beat}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Editable Hashtags (FB, IG, TikTok) */}
                  {activePlatform !== 'whatsapp' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                          <Hash className="w-3.5 h-3.5 text-[#C2002F]" />
                          Hashtags ({(copyBundle[activePlatform].hashtags || []).length})
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(
                              `tags-${activePlatform}`,
                              (copyBundle[activePlatform].hashtags || []).join(' '),
                              'Copied hashtags!'
                            )
                          }
                          className="text-xs font-semibold text-[#C2002F] hover:underline"
                        >
                          Copy Hashtags Only
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                        {(copyBundle[activePlatform].hashtags || []).map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700"
                          >
                            {tag}
                            <button
                              type="button"
                              onClick={() => handleRemoveTag(tag)}
                              className="text-slate-400 hover:text-red-500"
                              aria-label={`Remove ${tag}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="text"
                            value={newTagInput}
                            onChange={(e) => setNewTagInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleAddCustomTag()}
                            placeholder="+ Add #tag"
                            className="w-28 px-2 py-0.5 text-xs bg-white border border-slate-200 rounded-full outline-none focus:border-[#FF003E]"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Quick Copy & Direct Share Bar */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          `post-${activePlatform}`,
                          activePostText,
                          `Copied ${activePlatformMeta.label} post!`
                        )
                      }
                      className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-[#C2002F] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                    >
                      {copiedKey === `post-${activePlatform}` ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      Copy {activePlatformMeta.label} Post
                    </button>

                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        formatFullPlatformPost('whatsapp', copyBundle, utmUrl)
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Share WhatsApp
                    </a>

                    <a
                      href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(utmUrl)}&quote=${encodeURIComponent(copyBundle.facebook.caption || campaignTitle)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Share Facebook
                    </a>

                    <button
                      type="button"
                      disabled={publishingMeta !== null}
                      onClick={() => handlePublishMeta('facebook')}
                      className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {publishingMeta === 'facebook' ? 'Publishing FB...' : 'Publish to Facebook'}
                    </button>

                    <button
                      type="button"
                      disabled={publishingMeta !== null}
                      onClick={() => handlePublishMeta('instagram')}
                      className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 hover:opacity-95 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {publishingMeta === 'instagram' ? 'Publishing IG...' : 'Publish to Instagram'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('graphics')}
                      className="px-3.5 py-2 rounded-xl bg-[#FFF0F3] hover:bg-[#ff003eeb] text-[#C2002F] hover:text-white border border-[#FF003E]/25 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      Create Visual Card
                    </button>

                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 ml-auto"
                    >
                      <Download className="w-3.5 h-3.5" />
                      JSON
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Save & Schedule Panel */}
            <div className="bg-white/95 rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Tracked Campaign URL (UTM)
                  </label>
                  <input
                    type="url"
                    value={utmUrl}
                    onChange={(e) => setUtmUrl(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200 focus:border-[#FF003E] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Schedule Date & Time (Sri Lanka IST)
                  </label>
                  <input
                    type="datetime-local"
                    value={scheduledFor}
                    onChange={(e) => setScheduledFor(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:border-[#FF003E] outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveCampaign('DRAFT')}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Save className="w-4 h-4" />
                  {campaignId ? 'Update Draft' : 'Save Draft'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveCampaign('SCHEDULED')}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <Calendar className="w-4 h-4" />
                  Schedule Campaign
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveCampaign('PUBLISHED')}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <Send className="w-4 h-4" />
                  Save as Published
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: AI SHORT-FORM DETAILING VIDEO STUDIO (9:16) */}
      {activeTab === 'video' && (
        <AiShortVideoStudio
          selectedProduct={selectedProduct}
          onSelectProduct={handleSelectProduct}
          onGenerateCaptionForVideo={({ product, serviceLabel, targetVehicle: vehicle }) => {
            if (product) handleSelectProduct(product);
            if (vehicle) setTargetVehicle(vehicle);
            setCustomBrief(
              `Short-form vertical reel showcasing ${serviceLabel}${product ? ` using ${product.title}` : ''} for Sri Lankan motorists.`
            );
            setActivePlatform('tiktok');
            setActiveTab('studio');
            toast.info('Switched to AI Post Studio — click Generate for matching Shorts/TikTok/Reels captions!');
          }}
        />
      )}

      {/* TAB 3: BRANDED PROMO CARD GRAPHIC GENERATOR */}
      {activeTab === 'graphics' && (
        <SocialCardCanvas
          headline={creativeHeadline}
          badge={creativeBadge}
          priceLkr={displayEffectivePrice}
          comparePriceLkr={displayComparePrice}
          vehicleLabel={targetVehicle}
          promoCode={promoCode}
          productImageUrl={resolveProductImage(selectedProduct) || campaignImageUrl}
          onHeadlineChange={setCreativeHeadline}
          onBadgeChange={setCreativeBadge}
        />
      )}

      {/* TAB 3: CAMPAIGN QUEUE & CONTENT CALENDAR */}
      {activeTab === 'queue' && (
        <CampaignQueue
          campaigns={campaigns}
          loading={loadingCampaigns}
          statusFilter={queueStatusFilter}
          searchQuery={queueSearch}
          onStatusFilterChange={setQueueStatusFilter}
          onSearchChange={setQueueSearch}
          onLoadIntoStudio={handleLoadCampaignIntoStudio}
          onCopyAll={handleCopyCampaignPack}
          onMarkPublished={handleMarkPublished}
          onDuplicate={handleDuplicate}
          onDelete={handleDelete}
        />
      )}

      {/* TAB 4: UTM & HASHTAG LAB */}
      {activeTab === 'tools' && (
        <UtmAndHashtagTools
          defaultProductSlug={selectedProduct?.slug || ''}
          defaultProductTitle={selectedProduct?.title || ''}
          defaultProductSku={selectedProduct?.sku || ''}
          defaultPromoCode={promoCode}
          defaultVehicle={targetVehicle}
          brandSocials={brandSocials}
          onInsertHashtags={handleInsertHashtags}
        />
      )}
    </div>
  );
}
