'use client';

import React from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Files,
  Search,
  Trash2,
} from 'lucide-react';
import {
  CampaignStatus,
  SRI_LANKA_PEAK_POSTING_TIMES,
  SocialCampaignRecord,
  SocialPlatform,
} from '@/services/apiSocialMarketing';
import SafeImage from '@/components/UI/SafeImage';

interface CampaignQueueProps {
  campaigns: SocialCampaignRecord[];
  loading: boolean;
  statusFilter: CampaignStatus | 'ALL';
  searchQuery: string;
  onStatusFilterChange: (status: CampaignStatus | 'ALL') => void;
  onSearchChange: (q: string) => void;
  onLoadIntoStudio: (campaign: SocialCampaignRecord) => void;
  onCopyAll: (campaign: SocialCampaignRecord) => void;
  onMarkPublished: (campaign: SocialCampaignRecord) => void;
  onDuplicate: (campaign: SocialCampaignRecord) => void;
  onDelete: (campaign: SocialCampaignRecord) => void;
}

const STATUS_BADGE: Record<CampaignStatus, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-200',
  SCHEDULED: 'bg-blue-50 text-blue-700 border-blue-200',
  PUBLISHED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ARCHIVED: 'bg-amber-50 text-amber-700 border-amber-200',
};

const PLATFORM_LABELS: Record<SocialPlatform, { label: string; style: string }> = {
  facebook: { label: 'FB', style: 'bg-blue-50 text-blue-700 border-blue-200' },
  instagram: { label: 'IG', style: 'bg-pink-50 text-pink-700 border-pink-200' },
  tiktok: { label: 'TT', style: 'bg-slate-900 text-white border-slate-800' },
  whatsapp: { label: 'WA', style: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

export default function CampaignQueue({
  campaigns,
  loading,
  statusFilter,
  searchQuery,
  onStatusFilterChange,
  onSearchChange,
  onLoadIntoStudio,
  onCopyAll,
  onMarkPublished,
  onDuplicate,
  onDelete,
}: CampaignQueueProps) {
  const filters: Array<{ value: CampaignStatus | 'ALL'; label: string }> = [
    { value: 'ALL', label: 'All' },
    { value: 'DRAFT', label: 'Drafts' },
    { value: 'SCHEDULED', label: 'Scheduled' },
    { value: 'PUBLISHED', label: 'Published' },
  ];

  const formatDate = (iso: string | null) => {
    if (!iso) return 'Not scheduled';
    try {
      return new Date(iso).toLocaleString('en-LK', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white/90 backdrop-blur-xl rounded-2xl border border-slate-200/80 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          {filters.map((f) => {
            const active = statusFilter === f.value;
            return (
              <button
                key={f.value}
                type="button"
                onClick={() => onStatusFilterChange(f.value)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  active
                    ? 'bg-[#ff003eeb] text-white border-[#ff003eeb] shadow-2xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search campaigns, promo, vehicle..."
            className="w-full pl-9 pr-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:border-[#FF003E] focus:ring-2 focus:ring-[#FF003E]/15 outline-none"
          />
        </div>
      </div>

      {/* Campaign List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-44 rounded-2xl bg-white border border-slate-200/80 animate-pulse p-5"
            />
          ))}
        </div>
      ) : campaigns.length === 0 ? (
        <div className="bg-white/90 rounded-2xl border border-dashed border-slate-300 p-12 text-center">
          <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">No social campaigns saved yet</h3>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Generate multi-platform copy in the AI Post Studio and click &ldquo;Save Draft&rdquo; or
            &ldquo;Schedule&rdquo; to build your content calendar.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {campaigns.map((campaign) => (
            <div
              key={campaign.id}
              className="bg-white/95 rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-start gap-3 min-w-0">
                    {campaign.image_url && (
                      <div className="relative w-12 h-12 rounded-xl bg-slate-50 border border-slate-200/80 overflow-hidden shrink-0">
                        <SafeImage
                          images={[{ image_path: campaign.image_url }]}
                          alt={campaign.title}
                          fill
                          sizes="48px"
                          className="object-contain p-0.5"
                          fallback="/images/placeholders/612x612.png"
                        />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                            STATUS_BADGE[campaign.status] || STATUS_BADGE.DRAFT
                          }`}
                        >
                          {campaign.status}
                        </span>
                        {campaign.promo_code && (
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#FFF0F3] text-[#C2002F] border border-[#FF003E]/25">
                            {campaign.promo_code}
                          </span>
                        )}
                        {campaign.model_used && (
                          <span className="text-[10px] text-slate-400 font-medium">
                            {campaign.model_used}
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 line-clamp-2">
                        {campaign.title}
                      </h4>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {(campaign.platforms || []).map((p) => {
                      const badge = PLATFORM_LABELS[p];
                      if (!badge) return null;
                      return (
                        <span
                          key={p}
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${badge.style}`}
                        >
                          {badge.label}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {campaign.target_vehicle && (
                  <p className="text-xs text-slate-600 mb-2">
                    <span className="font-semibold text-slate-800">Target:</span>{' '}
                    {campaign.target_vehicle}
                  </p>
                )}

                {campaign.generated_copy?.facebook?.caption && (
                  <p className="text-xs text-slate-500 line-clamp-2 bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                    {campaign.generated_copy.facebook.caption}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {campaign.status === 'PUBLISHED'
                      ? `Published ${formatDate(campaign.published_at)}`
                      : `Schedule: ${formatDate(campaign.scheduled_for)}`}
                  </span>
                  {campaign.utm_url && (
                    <a
                      href={campaign.utm_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#C2002F] hover:underline font-medium"
                    >
                      Tracked Link
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onLoadIntoStudio(campaign)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-[#C2002F] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Open in Studio
                </button>
                <button
                  type="button"
                  onClick={() => onCopyAll(campaign)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Pack
                </button>
                {campaign.status !== 'PUBLISHED' && (
                  <button
                    type="button"
                    onClick={() => onMarkPublished(campaign)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Mark Published
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDuplicate(campaign)}
                  title="Duplicate campaign"
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors ml-auto"
                >
                  <Files className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(campaign)}
                  title="Delete campaign"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Sri Lanka Peak Engagement Time Guide */}
      <div className="bg-white/90 rounded-2xl border border-slate-200/80 p-5 shadow-xs">
        <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#C2002F]" />
          Sri Lanka Peak Posting Windows (IST / UTC+5:30)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {SRI_LANKA_PEAK_POSTING_TIMES.map((hint) => (
            <div
              key={hint.platform}
              className="rounded-xl bg-slate-50 border border-slate-100 p-3.5"
            >
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#C2002F] mb-1">
                {hint.platform}
              </div>
              <div className="text-xs font-bold text-slate-900 mb-1">{hint.window}</div>
              <p className="text-[11px] text-slate-500 leading-relaxed">{hint.reason}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
