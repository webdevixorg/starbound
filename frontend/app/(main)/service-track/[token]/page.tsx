'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import axiosInstanceNoAuth from '@/services/AxiosInstanceNoAuth';
import { LOGIVIS_BRAND } from '@/config/brand';

interface IntakePhoto {
  url: string;
  label?: string;
  media_type?: 'image' | 'video';
}

interface WorkflowEvent {
  id: string;
  stage: string;
  title: string;
  note: string;
  media_url?: string;
  media_type?: 'image' | 'video' | '';
  created_at: string;
}

interface PublicServiceTrackData {
  id: string;
  public_token: string;
  service_center_name: string;
  service_center_phone: string;
  service_center_city: string;
  license_plate: string;
  make: string;
  model: string;
  year: number | null;
  odometer_km: number | null;
  fuel_level: string;
  customer_name: string;
  service_notes: string;
  bay_status: string;
  bay_status_label: string;
  photos: IntakePhoto[];
  workflow_events: WorkflowEvent[];
  created_at: string | null;
  updated_at: string | null;
}

const STAGES = [
  { key: 'checked_in', label: 'Checked In' },
  { key: 'in_bay', label: 'In Service Bay' },
  { key: 'oil_and_filters', label: 'Oil & Filters' },
  { key: 'inspection_qc', label: 'Inspection & QC' },
  { key: 'ready_for_pickup', label: 'Ready for Pickup' },
  { key: 'delivered', label: 'Delivered' },
];

export default function PublicServiceTrackPage() {
  const params = useParams();
  const token = String(params?.token || '');
  const [data, setData] = useState<PublicServiceTrackData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await axiosInstanceNoAuth.get(`/service-track/${encodeURIComponent(token)}/`);
        if (active) setData(res.data);
      } catch (err: any) {
        if (active) {
          setError(
            err?.response?.status === 404
              ? 'This vehicle service tracking link was not found or has expired.'
              : 'Unable to load live service updates right now. Please try again shortly.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-[#ff003eeb] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-600">Loading live garage updates...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#DCE4EE] p-8 text-center space-y-4 shadow-xs">
          <h1 className="font-heading text-xl font-bold text-[#0F172A]">Service Link Unavailable</h1>
          <p className="text-sm text-slate-600">{error}</p>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#ff003eeb] text-white text-xs font-bold uppercase tracking-wider"
          >
            Visit {LOGIVIS_BRAND.name}
          </Link>
        </div>
      </div>
    );
  }

  const currentStageIndex = Math.max(
    0,
    STAGES.findIndex((s) => s.key === data.bay_status)
  );

  return (
    <div className="min-h-screen bg-[#F4F7FB] py-8 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header Card */}
        <div className="bg-[#0B1320] text-white rounded-3xl p-6 sm:p-8 shadow-lg space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-bold uppercase tracking-wider text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              {data.bay_status_label}
            </span>
            <span className="text-xs text-slate-400 font-mono">
              {data.service_center_name}
              {data.service_center_city ? ` · ${data.service_center_city}` : ''}
            </span>
          </div>

          <div>
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight">
              {data.license_plate} — {[data.year, data.make, data.model].filter(Boolean).join(' ')}
            </h1>
            {data.customer_name && (
              <p className="text-sm text-slate-300 mt-1">Prepared for {data.customer_name}</p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="bg-white/5 border border-white/10 rounded-xl p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Mileage</p>
              <p className="text-sm font-bold mt-0.5">
                {data.odometer_km ? `${data.odometer_km.toLocaleString()} km` : 'Recorded'}
              </p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Fuel Level</p>
              <p className="text-sm font-bold mt-0.5">{data.fuel_level || '—'}</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Check-In</p>
              <p className="text-sm font-bold mt-0.5">
                {data.created_at ? new Date(data.created_at).toLocaleDateString() : 'Today'}
              </p>
            </div>
          </div>
        </div>

        {/* Stage Progress Bar */}
        <div className="bg-white rounded-2xl border border-[#DCE4EE] p-5 shadow-xs">
          <h2 className="font-heading text-xs font-bold uppercase tracking-wider text-slate-500 mb-4">
            Live Service Bay Progress
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            {STAGES.map((stage, idx) => {
              const reached = idx <= currentStageIndex;
              const isCurrent = idx === currentStageIndex;
              return (
                <div
                  key={stage.key}
                  className={`rounded-xl px-2.5 py-2 text-center border text-[11px] font-bold transition-colors ${
                    isCurrent
                      ? 'bg-[#FFF0F3] border-[#FF003E] text-[#C2002F]'
                      : reached
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-slate-50 border-slate-200 text-slate-400'
                  }`}
                >
                  {stage.label}
                </div>
              );
            })}
          </div>
        </div>

        {/* Service Updates & Video Clips */}
        <div className="bg-white rounded-2xl border border-[#DCE4EE] p-6 shadow-xs space-y-5">
          <div>
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              Service Updates, Photos &amp; Video Clips
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live proof of oil changes, filter replacements, and inspections from your technician.
            </p>
          </div>

          {data.workflow_events.length === 0 ? (
            <p className="text-sm text-slate-500 bg-slate-50 rounded-xl p-4 border border-slate-200/70">
              Your vehicle is checked in. Live service updates and video clips will appear here as work progresses.
            </p>
          ) : (
            <div className="space-y-4">
              {data.workflow_events.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-slate-900 text-sm">{ev.title}</h3>
                    <span className="text-[11px] text-slate-500">
                      {ev.created_at ? new Date(ev.created_at).toLocaleString() : ''}
                    </span>
                  </div>
                  {ev.note && <p className="text-xs text-slate-700 leading-relaxed">{ev.note}</p>}

                  {ev.media_url && ev.media_type === 'video' && (
                    <div className="rounded-xl overflow-hidden bg-black border border-slate-200">
                      <video
                        src={ev.media_url}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full max-h-[420px]"
                      />
                    </div>
                  )}

                  {ev.media_url && ev.media_type !== 'video' && (
                    <a href={ev.media_url} target="_blank" rel="noopener noreferrer" className="block">
                      <img
                        src={ev.media_url}
                        alt={ev.title}
                        className="w-full max-h-[380px] object-cover rounded-xl border border-slate-200"
                      />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Arrival Condition Photos */}
        {data.photos.length > 0 && (
          <div className="bg-white rounded-2xl border border-[#DCE4EE] p-6 shadow-xs space-y-4">
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              Arrival Condition Photos ({data.photos.length})
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {data.photos.map((photo, idx) => (
                <a
                  key={`${photo.url}-${idx}`}
                  href={photo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-square block"
                >
                  <img
                    src={photo.url}
                    alt={photo.label || `Arrival photo ${idx + 1}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                  {photo.label && (
                    <span className="absolute bottom-2 left-2 bg-black/70 text-white text-[10px] font-bold px-2 py-0.5 rounded">
                      {photo.label}
                    </span>
                  )}
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Footer Support */}
        <div className="text-center text-xs text-slate-500 pt-2 pb-6">
          Powered by <strong className="text-slate-700">{LOGIVIS_BRAND.name}</strong> · Need genuine
          parts or support? WhatsApp{' '}
          <a href={LOGIVIS_BRAND.phoneHref} className="text-[#C2002F] font-semibold hover:underline">
            {LOGIVIS_BRAND.phoneDisplay}
          </a>
        </div>
      </div>
    </div>
  );
}
