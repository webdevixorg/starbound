'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Truck,
  MapPin,
  PackageCheck,
  Box,
  Clock,
  ChevronRight,
  CheckCircle2,
  Navigation,
  Building2,
  Phone,
  RefreshCw,
  AlertTriangle,
  Search,
  LocateFixed,
  ExternalLink,
  Undo2,
  Car,
  UserCheck,
  Warehouse,
  Radio,
} from 'lucide-react';
import { toast } from 'react-toastify';
import Skeleton from 'react-loading-skeleton';
import 'react-toastify/dist/ReactToastify.css';
import 'react-loading-skeleton/dist/skeleton.css';
import {
  type DeliveryRun,
  type AgentProfile,
  type AgentDispatchStats,
  type GeoCoords,
  fetchDispatchQueue,
  fetchAgentSummary,
  claimDeliveryRun,
  releaseDeliveryRun,
  markRunPickedUp,
  markRunDelivered,
  updateAgentProfile,
  getNextStopInfo,
  getPickupAddressText,
  getDropoffAddressText,
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsEmbedUrl,
} from '@/services/apiAgentDispatch';

type AgentTab = 'active' | 'available' | 'completed';
type UrgencyFilter = 'all' | 'urgent' | 'standard';
type GpsState = 'off' | 'locating' | 'active' | 'denied' | 'unsupported';

function formatRelativeTime(isoDate: string): string {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString('en-LK', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatSyncTime(date: Date | null): string {
  if (!date) return 'Not synced';
  return date.toLocaleTimeString('en-LK', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getStatusMeta(status: DeliveryRun['status']) {
  switch (status) {
    case 'pending':
      return {
        label: 'Awaiting Pickup Assignment',
        badge: 'bg-amber-50 text-amber-800 border-amber-200',
        bar: 'bg-amber-500',
      };
    case 'sourced':
      return {
        label: 'Ready at Supplier',
        badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        bar: 'bg-emerald-500',
      };
    case 'assigned_to_staff':
      return {
        label: 'Head to Pickup',
        badge: 'bg-blue-50 text-blue-700 border-blue-200',
        bar: 'bg-blue-600',
      };
    case 'in_transit':
      return {
        label: 'In Transit to Drop-off',
        badge: 'bg-orange-50 text-[#C2002F] border-orange-200',
        bar: 'bg-[#C2002F]',
      };
    case 'delivered':
      return {
        label: 'Delivered',
        badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        bar: 'bg-emerald-600',
      };
    default:
      return {
        label: status.replace(/_/g, ' '),
        badge: 'bg-slate-100 text-slate-700 border-slate-200',
        bar: 'bg-slate-400',
      };
  }
}

export default function StaffAgentDashboardPage() {
  const [runs, setRuns] = useState<DeliveryRun[]>([]);
  const [profile, setProfile] = useState<AgentProfile | null>(null);
  const [summaryStats, setSummaryStats] = useState<AgentDispatchStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  const [activeTab, setActiveTab] = useState<AgentTab>('active');
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [dutyToggling, setDutyToggling] = useState(false);

  // Live Browser Geolocation State (real opt-in GPS)
  const [gpsState, setGpsState] = useState<GpsState>('off');
  const [coords, setCoords] = useState<GeoCoords | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const loadData = useCallback(async (opts?: { silent?: boolean }) => {
    const isSilent = opts?.silent === true;
    if (isSilent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const [queueData, summaryData] = await Promise.all([
        fetchDispatchQueue(),
        fetchAgentSummary().catch(() => null),
      ]);
      setRuns(queueData);
      if (summaryData) {
        setProfile(summaryData.profile);
        setSummaryStats(summaryData.stats);
      }
      setLastSyncedAt(new Date());
    } catch (err: unknown) {
      const apiError = (err as { response?: { data?: { error?: string; detail?: string } } })
        ?.response?.data;
      toast.error(apiError?.error || apiError?.detail || 'Failed to load delivery runs.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const interval = setInterval(() => {
      loadData({ silent: true });
    }, 30000);
    return () => clearInterval(interval);
  }, [loadData]);

  // Cleanup geolocation watcher on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const toggleLiveGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsState('unsupported');
      toast.error('Geolocation is not supported by this browser.');
      return;
    }

    if (gpsState === 'active' || gpsState === 'locating') {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setCoords(null);
      setGpsState('off');
      return;
    }

    setGpsState('locating');
    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: Math.round(position.coords.accuracy),
          updatedAt: Date.now(),
        });
        setGpsState('active');
      },
      (error) => {
        if (watchIdRef.current !== null) {
          navigator.geolocation.clearWatch(watchIdRef.current);
          watchIdRef.current = null;
        }
        if (error.code === error.PERMISSION_DENIED) {
          setGpsState('denied');
          toast.error('Location permission was denied. Enable GPS in browser settings for live route origin.');
        } else {
          setGpsState('off');
          toast.error('Unable to acquire GPS signal right now.');
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }
    );
  };

  const handleToggleDutyStatus = async () => {
    if (!profile) return;
    setDutyToggling(true);
    try {
      const updated = await updateAgentProfile({ active_status: !profile.active_status });
      setProfile(updated);
      toast.success(
        updated.active_status ? 'You are now On Duty for deliveries.' : 'You are now Off Duty.'
      );
    } catch (err: unknown) {
      const apiError = (err as { response?: { data?: { error?: string } } })?.response?.data;
      toast.error(apiError?.error || 'Could not update duty status.');
    } finally {
      setDutyToggling(false);
    }
  };

  const handleRunAction = async (
    runId: string,
    action: 'assign' | 'unassign' | 'pickup' | 'deliver'
  ) => {
    setActionLoadingId(runId);
    try {
      if (action === 'assign') {
        await claimDeliveryRun(runId);
        toast.success('Run claimed! Head to the pickup location.');
        setActiveTab('active');
        setSelectedRunId(runId);
      } else if (action === 'unassign') {
        await releaseDeliveryRun(runId);
        toast.info('Run released back to the available dispatch queue.');
      } else if (action === 'pickup') {
        await markRunPickedUp(runId);
        toast.success('Pickup confirmed! Proceed to the service center drop-off.');
        setSelectedRunId(runId);
      } else if (action === 'deliver') {
        await markRunDelivered(runId);
        toast.success('Delivery confirmed! Great work.');
      }
      await loadData({ silent: true });
    } catch (err: unknown) {
      const apiError = (err as { response?: { data?: { error?: string; detail?: string } } })
        ?.response?.data;
      toast.error(apiError?.error || apiError?.detail || `Failed to complete ${action} action.`);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Partition runs strictly from real status & assignment fields
  const activeRuns = useMemo(
    () =>
      runs.filter(
        (r) =>
          r.assigned_staff !== null &&
          (r.status === 'assigned_to_staff' || r.status === 'in_transit')
      ),
    [runs]
  );

  const availableRuns = useMemo(
    () =>
      runs.filter(
        (r) =>
          r.assigned_staff === null &&
          !r.third_party_delivery &&
          (r.status === 'pending' || r.status === 'sourced')
      ),
    [runs]
  );

  const completedRuns = useMemo(
    () => runs.filter((r) => r.status === 'delivered'),
    [runs]
  );

  // Keep selected active run synced with available active runs
  const focusedRun = useMemo(() => {
    if (activeRuns.length === 0) return null;
    if (selectedRunId) {
      const match = activeRuns.find((r) => r.id === selectedRunId);
      if (match) return match;
    }
    // Prioritize in_transit runs first, then urgent runs
    return (
      activeRuns.find((r) => r.status === 'in_transit') ||
      activeRuns.find((r) => r.urgency === 'urgent') ||
      activeRuns[0]
    );
  }, [activeRuns, selectedRunId]);

  const tabRuns = useMemo(() => {
    const base =
      activeTab === 'active'
        ? activeRuns
        : activeTab === 'available'
          ? availableRuns
          : completedRuns;

    const q = searchQuery.trim().toLowerCase();
    return base.filter((run) => {
      if (urgencyFilter !== 'all' && run.urgency !== urgencyFilter) return false;
      if (!q) return true;
      const haystack = [
        run.id,
        run.part_name,
        run.oem_or_sku,
        run.vehicle_ref,
        run.service_center_name,
        run.service_center_details?.center_name,
        run.service_center_details?.address,
        run.service_center_details?.city,
        run.pickup_details?.name,
        run.pickup_details?.address,
        run.job_card_summary?.vehicle?.license_plate,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [activeTab, activeRuns, availableRuns, completedRuns, urgencyFilter, searchQuery]);

  // Live KPI metrics (prefer server summary, fall back cleanly to loaded queue counts)
  const kpis = useMemo(() => {
    const pendingPickup =
      summaryStats?.assigned_pending_pickup ??
      activeRuns.filter((r) => r.status === 'assigned_to_staff').length;
    const inTransit =
      summaryStats?.in_transit ??
      activeRuns.filter((r) => r.status === 'in_transit').length;
    const availableCount = summaryStats?.available_to_claim ?? availableRuns.length;
    const deliveredTotal = summaryStats?.delivered_total ?? completedRuns.length;
    const urgentCount =
      summaryStats?.urgent_active ??
      [...activeRuns, ...availableRuns].filter((r) => r.urgency === 'urgent').length;
    return { pendingPickup, inTransit, availableCount, deliveredTotal, urgentCount };
  }, [summaryStats, activeRuns, availableRuns, completedRuns]);

  const focusedNextStop = focusedRun ? getNextStopInfo(focusedRun) : null;
  const focusedMapEmbedUrl = focusedNextStop ? buildGoogleMapsEmbedUrl(focusedNextStop.query) : '';
  const focusedDirectionsUrl = focusedRun && focusedNextStop
    ? buildGoogleMapsDirectionsUrl(
        focusedNextStop.query,
        coords,
        focusedNextStop.type === 'dropoff' ? getPickupAddressText(focusedRun) : undefined
      )
    : '';

  return (
    <div className="space-y-6 pb-12">
      {/* Header & Live Agent Status Bar */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="bg-gradient-to-br from-[#C2002F] to-orange-600 p-3 rounded-2xl shadow-md shadow-red-600/20 shrink-0">
              <Truck className="w-7 h-7 text-white" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  Delivery Agent Runs
                </h1>
                {profile?.vehicle_number && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200">
                    <Car className="w-3.5 h-3.5 text-slate-500" />
                    {profile.vehicle_number}
                  </span>
                )}
              </div>
              <p className="text-slate-500 text-sm mt-1">
                {profile?.full_name
                  ? `Signed in as ${profile.full_name} • Live dispatch queue synced at ${formatSyncTime(lastSyncedAt)}`
                  : `Live pickup & drop-off dispatch queue • Synced at ${formatSyncTime(lastSyncedAt)}`}
              </p>
            </div>
          </div>

          {/* Controls: Duty Toggle, Live GPS Toggle, Refresh */}
          <div className="flex flex-wrap items-center gap-2.5">
            {profile && (
              <button
                type="button"
                onClick={handleToggleDutyStatus}
                disabled={dutyToggling}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all disabled:opacity-60 ${
                  profile.active_status
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    profile.active_status ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                  }`}
                />
                {dutyToggling ? 'Updating...' : profile.active_status ? 'On Duty' : 'Off Duty'}
              </button>
            )}

            <button
              type="button"
              onClick={toggleLiveGps}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                gpsState === 'active'
                  ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                  : gpsState === 'locating'
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
              title="Use your device GPS as the starting origin for Google Maps turn-by-turn directions"
            >
              <LocateFixed
                className={`w-4 h-4 ${gpsState === 'locating' ? 'animate-spin' : ''}`}
              />
              {gpsState === 'active'
                ? `GPS Live (±${coords?.accuracy ?? 0}m)`
                : gpsState === 'locating'
                  ? 'Locating GPS...'
                  : gpsState === 'denied'
                    ? 'GPS Denied'
                    : 'Enable Live GPS'}
            </button>

            <button
              type="button"
              onClick={() => loadData({ silent: true })}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Live KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5 pt-5 border-t border-slate-100">
          <div className="rounded-2xl bg-blue-50/70 border border-blue-100 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
              Pending Pickup
            </p>
            <p className="text-2xl font-black text-slate-900 mt-1">
              {loading ? '—' : kpis.pendingPickup}
            </p>
          </div>
          <div className="rounded-2xl bg-orange-50/70 border border-orange-100 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#C2002F]">
              In Transit
            </p>
            <p className="text-2xl font-black text-slate-900 mt-1">
              {loading ? '—' : kpis.inTransit}
            </p>
          </div>
          <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Available Queue
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <p className="text-2xl font-black text-slate-900">
                {loading ? '—' : kpis.availableCount}
              </p>
              {kpis.urgentCount > 0 && (
                <span className="text-[11px] font-bold text-red-600 flex items-center gap-0.5">
                  <AlertTriangle className="w-3 h-3" /> {kpis.urgentCount} urgent
                </span>
              )}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Completed Runs
            </p>
            <p className="text-2xl font-black text-slate-900 mt-1">
              {loading ? '—' : kpis.deliveredTotal}
            </p>
          </div>
        </div>
      </div>

      {/* Live Route & Navigation Panel (shown whenever the agent has at least one active run) */}
      {focusedRun && focusedNextStop && (
        <div className="bg-slate-950 rounded-3xl p-5 sm:p-6 shadow-xl border border-slate-800 text-white">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <Navigation className="w-5 h-5 text-orange-400" />
              <h2 className="font-bold text-lg">Live Route Navigation</h2>
              <span className="text-xs font-mono bg-slate-800 text-slate-300 px-2.5 py-0.5 rounded-md border border-slate-700">
                #{focusedRun.id.substring(0, 8).toUpperCase()}
              </span>
            </div>

            {activeRuns.length > 1 && (
              <div className="flex items-center gap-2">
                <label htmlFor="active-route-selector" className="text-xs text-slate-400 font-semibold">
                  Route Stop:
                </label>
                <select
                  id="active-route-selector"
                  value={focusedRun.id}
                  onChange={(e) => setSelectedRunId(e.target.value)}
                  className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  {activeRuns.map((r) => (
                    <option key={r.id} value={r.id}>
                      #{r.id.substring(0, 8).toUpperCase()} — {r.part_name} (
                      {r.status === 'in_transit' ? 'Drop-off' : 'Pickup'})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Real Interactive Google Maps Embed */}
            <div className="lg:col-span-8 rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 min-h-[280px] relative">
              <iframe
                title={`Map for ${focusedNextStop.name}`}
                src={focusedMapEmbedUrl}
                className="w-full h-full min-h-[280px] border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
              {coords && (
                <div className="absolute bottom-3 left-3 bg-slate-950/90 backdrop-blur-md text-[11px] font-mono text-emerald-300 px-2.5 py-1 rounded-lg border border-slate-700 flex items-center gap-1.5">
                  <Radio className="w-3 h-3 text-emerald-400 animate-pulse" />
                  GPS: {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                </div>
              )}
            </div>

            {/* Real Next Stop Details + Action Controls */}
            <div className="lg:col-span-4 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                {/* 3-Step Real Progress Indicator */}
                <div className="bg-slate-900 rounded-2xl p-3.5 border border-slate-800">
                  <div className="flex items-center justify-between text-[11px] font-bold mb-2">
                    <span className="text-emerald-400">1. Claimed</span>
                    <span
                      className={
                        focusedRun.status === 'in_transit'
                          ? 'text-emerald-400'
                          : 'text-orange-400'
                      }
                    >
                      2. Picked Up
                    </span>
                    <span className="text-slate-500">3. Delivered</span>
                  </div>
                  <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        focusedRun.status === 'in_transit'
                          ? 'w-2/3 bg-gradient-to-r from-emerald-500 to-orange-500'
                          : 'w-1/3 bg-blue-500'
                      }`}
                    />
                  </div>
                </div>

                {/* Next Stop Card */}
                <div className="bg-slate-900 rounded-2xl p-4 border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-orange-400">
                      Next Stop • {focusedNextStop.label}
                    </span>
                    {focusedRun.urgency === 'urgent' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-red-500/20 text-red-300 border border-red-500/40">
                        URGENT
                      </span>
                    )}
                  </div>

                  <div>
                    <p className="text-white font-bold text-base leading-snug">
                      {focusedNextStop.name}
                    </p>
                    <p className="text-slate-400 text-xs mt-1">
                      {focusedNextStop.address || 'Address not specified on profile'}
                    </p>
                  </div>

                  {(focusedNextStop.contactName || focusedNextStop.phone) && (
                    <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-300 truncate">
                        Contact: {focusedNextStop.contactName || 'Desk'}
                      </span>
                      {focusedNextStop.phone && (
                        <a
                          href={`tel:${focusedNextStop.phone}`}
                          className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-bold shrink-0"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          {focusedNextStop.phone}
                        </a>
                      )}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-800 text-xs text-slate-400 flex items-center justify-between">
                    <span className="truncate">
                      Part: <strong className="text-slate-200">{focusedRun.part_name}</strong>
                    </span>
                    <span className="font-mono text-slate-300 shrink-0 ml-2">
                      Qty {focusedRun.quantity}
                    </span>
                  </div>
                </div>
              </div>

              {/* Navigation & Direct Action Buttons */}
              <div className="space-y-2.5">
                <a
                  href={focusedDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 px-4 rounded-xl text-sm transition-colors shadow-lg shadow-orange-500/20 flex items-center justify-center gap-2"
                >
                  <Navigation className="w-4 h-4" />
                  Navigate in Google Maps
                  <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                </a>

                {focusedRun.status === 'assigned_to_staff' ? (
                  <button
                    type="button"
                    onClick={() => handleRunAction(focusedRun.id, 'pickup')}
                    disabled={actionLoadingId === focusedRun.id}
                    className="w-full bg-white text-slate-950 hover:bg-slate-100 font-bold py-2.5 px-4 rounded-xl text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <PackageCheck className="w-4 h-4" />
                    {actionLoadingId === focusedRun.id ? 'Updating...' : 'Confirm Pickup'}
                  </button>
                ) : focusedRun.status === 'in_transit' ? (
                  <button
                    type="button"
                    onClick={() => handleRunAction(focusedRun.id, 'deliver')}
                    disabled={actionLoadingId === focusedRun.id}
                    className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-2.5 px-4 rounded-xl text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {actionLoadingId === focusedRun.id ? 'Updating...' : 'Confirm Delivery'}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tabs + Search & Urgency Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5 p-1 bg-slate-200/70 rounded-2xl w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('active')}
            className={`px-4 sm:px-5 py-2.5 rounded-xl font-bold text-sm transition-all ${
              activeTab === 'active'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            My Active Runs
            <span
              className={`ml-2 inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs ${
                activeTab === 'active'
                  ? 'bg-orange-100 text-[#C2002F]'
                  : 'bg-slate-300/70 text-slate-700'
              }`}
            >
              {activeRuns.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('available')}
            className={`px-4 sm:px-5 py-2.5 rounded-xl font-bold text-sm transition-all ${
              activeTab === 'available'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Available to Claim
            <span
              className={`ml-2 inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs ${
                activeTab === 'available'
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-slate-300/70 text-slate-700'
              }`}
            >
              {availableRuns.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('completed')}
            className={`px-4 sm:px-5 py-2.5 rounded-xl font-bold text-sm transition-all ${
              activeTab === 'completed'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Completed
            <span
              className={`ml-2 inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs ${
                activeTab === 'completed'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-300/70 text-slate-700'
              }`}
            >
              {completedRuns.length}
            </span>
          </button>
        </div>

        {/* Search + Urgency Filter */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search part, SKU, center, supplier..."
              className="w-full sm:w-64 pl-9 pr-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C2002F]/20 focus:border-[#C2002F]"
            />
          </div>

          <select
            aria-label="Filter by urgency"
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value as UrgencyFilter)}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#C2002F]/20 focus:border-[#C2002F]"
          >
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent Only</option>
            <option value="standard">Standard Only</option>
          </select>
        </div>
      </div>

      {/* Runs List */}
      <div className="space-y-4">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 space-y-4"
              >
                <Skeleton height={24} width="65%" className="rounded-lg" />
                <Skeleton height={18} width="45%" className="rounded-lg" />
                <Skeleton height={72} className="rounded-xl" />
                <Skeleton height={44} className="rounded-xl" />
              </div>
            ))}
          </div>
        ) : tabRuns.length === 0 ? (
          <div className="bg-white border border-slate-200/80 rounded-3xl py-16 px-6 text-center shadow-sm flex flex-col items-center justify-center">
            <div className="bg-slate-50 p-4 rounded-full mb-4 border border-slate-100">
              <Box className="w-10 h-10 text-slate-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-1.5">
              {searchQuery || urgencyFilter !== 'all'
                ? 'No matching delivery runs'
                : activeTab === 'available'
                  ? 'No unassigned runs available'
                  : activeTab === 'active'
                    ? 'No active delivery runs'
                    : 'No completed deliveries yet'}
            </h3>
            <p className="text-slate-500 text-sm max-w-md mx-auto">
              {searchQuery || urgencyFilter !== 'all'
                ? 'Try clearing your search text or switching the priority filter.'
                : activeTab === 'available'
                  ? 'New sourced part requests from service centers will appear here automatically.'
                  : activeTab === 'active'
                    ? 'Check the "Available to Claim" tab to pick up a new delivery run.'
                    : 'Once you mark a delivery as completed, it will appear in your history here.'}
            </p>
            {activeTab === 'active' && availableRuns.length > 0 && !searchQuery && (
              <button
                type="button"
                onClick={() => setActiveTab('available')}
                className="mt-5 px-5 py-2.5 rounded-xl bg-[#C2002F] hover:bg-[#a30027] text-white font-bold text-sm transition-colors"
              >
                View {availableRuns.length} Available Run{availableRuns.length > 1 ? 's' : ''}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {tabRuns.map((run) => {
              const statusMeta = getStatusMeta(run.status);
              const pickup = run.pickup_details;
              const dropoff = run.service_center_details;
              const nextStop = getNextStopInfo(run);
              const isBusy = actionLoadingId === run.id;
              const isFocused = focusedRun?.id === run.id;
              const vehicleLabel = run.job_card_summary?.vehicle
                ? `${run.job_card_summary.vehicle.year} ${run.job_card_summary.vehicle.make} ${run.job_card_summary.vehicle.model} (${run.job_card_summary.vehicle.license_plate})`
                : run.vehicle_ref || '';

              const directionsHref = buildGoogleMapsDirectionsUrl(
                nextStop.query,
                coords,
                run.status === 'in_transit' ? getPickupAddressText(run) : undefined
              );

              return (
                <div
                  key={run.id}
                  className={`bg-white rounded-3xl border p-6 flex flex-col justify-between transition-all duration-200 relative overflow-hidden shadow-sm hover:shadow-md ${
                    isFocused
                      ? 'border-orange-400 ring-2 ring-orange-500/15'
                      : 'border-slate-200/80'
                  }`}
                >
                  {/* Left Status Accent Bar */}
                  <div className={`absolute top-0 left-0 w-1.5 h-full ${statusMeta.bar}`} />

                  <div>
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="font-mono text-xs font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                            #{run.id.substring(0, 8).toUpperCase()}
                          </span>
                          {run.urgency === 'urgent' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-red-50 text-red-700 border border-red-200">
                              <AlertTriangle className="w-3 h-3" />
                              URGENT
                            </span>
                          )}
                          <span className="text-xs text-slate-400 font-medium flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatRelativeTime(run.created_at)}
                          </span>
                        </div>

                        <h3 className="font-extrabold text-slate-900 text-lg leading-snug">
                          {run.part_name}
                        </h3>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs text-slate-500 font-medium">
                          <span className="inline-flex items-center gap-1">
                            <Box className="w-3.5 h-3.5 text-slate-400" />
                            Qty: <strong className="text-slate-700">{run.quantity}</strong>
                          </span>
                          {(run.oem_or_sku || pickup?.sku) && (
                            <span className="font-mono bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded text-[11px] text-slate-600">
                              SKU: {pickup?.sku || run.oem_or_sku}
                            </span>
                          )}
                          {vehicleLabel && (
                            <span className="inline-flex items-center gap-1 text-slate-600">
                              <Car className="w-3.5 h-3.5 text-slate-400" />
                              {vehicleLabel}
                            </span>
                          )}
                        </div>
                      </div>

                      <span
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-full border whitespace-nowrap shrink-0 ${statusMeta.badge}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>

                    {/* Real Pickup & Drop-off Timeline */}
                    <div className="flex flex-col gap-4 relative my-5 pl-1">
                      <div className="absolute left-[19px] top-6 bottom-6 w-0.5 bg-slate-200" />

                      {/* Pickup Stop */}
                      <div className="flex items-start gap-3.5 relative z-10">
                        <div className="bg-slate-900 rounded-full p-2 ring-4 ring-white shrink-0">
                          {pickup?.source_type === 'supplier' ? (
                            <Building2 className="w-3.5 h-3.5 text-white" />
                          ) : (
                            <Warehouse className="w-3.5 h-3.5 text-white" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                              Pickup • {pickup?.source_type === 'supplier' ? 'Supplier' : 'Warehouse'}
                            </p>
                            {pickup?.b2b_status && (
                              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                {pickup.b2b_status.replace(/_/g, ' ')}
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-bold text-slate-900">
                            {pickup?.name || 'Logivis Central Warehouse'}
                          </p>
                          {pickup?.address ? (
                            <p className="text-xs text-slate-500 mt-0.5">{pickup.address}</p>
                          ) : (
                            <p className="text-xs text-slate-400 mt-0.5 italic">
                              No street address saved on supplier profile
                            </p>
                          )}
                          {(pickup?.contact_name || pickup?.phone) && (
                            <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs">
                              {pickup.contact_name && (
                                <span className="text-slate-600 inline-flex items-center gap-1">
                                  <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                                  {pickup.contact_name}
                                </span>
                              )}
                              {pickup.phone && (
                                <a
                                  href={`tel:${pickup.phone}`}
                                  className="text-blue-600 hover:underline font-semibold inline-flex items-center gap-1"
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                  {pickup.phone}
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Drop-off Stop */}
                      <div className="flex items-start gap-3.5 relative z-10">
                        <div className="bg-[#C2002F] rounded-full p-2 ring-4 ring-white shrink-0">
                          <MapPin className="w-3.5 h-3.5 text-white" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                            Deliver To • Service Center
                          </p>
                          <p className="text-sm font-bold text-slate-900">
                            {dropoff?.center_name || run.service_center_name || 'Service Center'}
                          </p>
                          {dropoff?.address || dropoff?.city ? (
                            <p className="text-xs text-slate-500 mt-0.5">
                              {[dropoff.address, dropoff.city].filter(Boolean).join(', ')}
                            </p>
                          ) : (
                            <p className="text-xs text-slate-400 mt-0.5 italic">
                              No street address saved on service center profile
                            </p>
                          )}
                          {(dropoff?.contact_name || dropoff?.phone) && (
                            <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs">
                              {dropoff.contact_name && (
                                <span className="text-slate-600 inline-flex items-center gap-1">
                                  <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                                  {dropoff.contact_name}
                                </span>
                              )}
                              {dropoff.phone && (
                                <a
                                  href={`tel:${dropoff.phone}`}
                                  className="text-blue-600 hover:underline font-semibold inline-flex items-center gap-1"
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                  {dropoff.phone}
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  <div className="pt-4 border-t border-slate-100 space-y-2.5">
                    {!run.assigned_staff && (run.status === 'pending' || run.status === 'sourced') ? (
                      <button
                        type="button"
                        onClick={() => handleRunAction(run.id, 'assign')}
                        disabled={isBusy}
                        className="w-full bg-[#C2002F] hover:bg-[#a30027] text-white py-3 px-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                      >
                        {isBusy ? (
                          <Clock className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            Claim Delivery Run
                            <ChevronRight className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    ) : run.status === 'assigned_to_staff' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRunAction(run.id, 'pickup')}
                          disabled={isBusy}
                          className="w-full bg-slate-900 hover:bg-black text-white py-3 px-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                        >
                          {isBusy ? (
                            <Clock className="w-4 h-4 animate-spin" />
                          ) : (
                            <>
                              <PackageCheck className="w-4 h-4" />
                              Mark Picked Up
                            </>
                          )}
                        </button>
                        <div className="grid grid-cols-2 gap-2">
                          <a
                            href={directionsHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <Navigation className="w-3.5 h-3.5 text-orange-600" />
                            Route to Pickup
                          </a>
                          <button
                            type="button"
                            onClick={() => handleRunAction(run.id, 'unassign')}
                            disabled={isBusy}
                            className="py-2 px-3 rounded-xl bg-white hover:bg-red-50 text-slate-600 hover:text-red-700 border border-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                          >
                            <Undo2 className="w-3.5 h-3.5" />
                            Release Run
                          </button>
                        </div>
                      </>
                    ) : run.status === 'in_transit' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRunAction(run.id, 'deliver')}
                          disabled={isBusy}
                          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 px-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                        >
                          {isBusy ? (
                            <Clock className="w-4 h-4 animate-spin" />
                          ) : (
                            <>
                              <CheckCircle2 className="w-4 h-4" />
                              Mark Delivered
                            </>
                          )}
                        </button>
                        <div className="flex items-center gap-2">
                          <a
                            href={directionsHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 py-2 px-3 rounded-xl bg-orange-50 hover:bg-orange-100 text-[#C2002F] border border-orange-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            Navigate to Drop-off
                          </a>
                          {activeRuns.length > 1 && !isFocused && (
                            <button
                              type="button"
                              onClick={() => setSelectedRunId(run.id)}
                              className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
                            >
                              Show on Map
                            </button>
                          )}
                        </div>
                      </>
                    ) : run.status === 'delivered' ? (
                      <div className="w-full bg-emerald-50 text-emerald-700 py-2.5 px-4 rounded-2xl text-xs font-bold flex items-center justify-between border border-emerald-200/70">
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" />
                          Delivered to {dropoff?.center_name || run.service_center_name}
                        </span>
                        <a
                          href={buildGoogleMapsDirectionsUrl(getDropoffAddressText(run))}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-800 hover:underline inline-flex items-center gap-1"
                        >
                          Map <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
