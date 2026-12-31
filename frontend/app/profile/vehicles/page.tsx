'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  Calendar,
  CalendarClock,
  Car,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cpu,
  Edit3,
  ExternalLink,
  Gauge,
  MessageCircle,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useSelectedVehicle } from '@/context/VehicleContext';
import { LOGIVIS_BRAND } from '@/config/brand';
import { getPublicImageUrl } from '@/helpers/media';
import api from '@/services/AxiosInstance';
import LoadingScreen from '@/components/UI/LoadingScreen';
import ProfileBreadcrumbs from '@/components/UI/ProfileBreadcrumbs';
import VehiclePickerModal, { type VehicleFormPayload } from '@/components/Profile/VehiclePickerModal';
import {
  MAINTENANCE_PARTS,
  addMonthsIso,
  batchLookupObdDtcs,
  buildVehicleTrackers,
  createVehicleObdLog,
  createVehicleReplacement,
  deleteVehicleObdLog,
  deleteVehicleReplacement,
  fetchVehicleObdLogs,
  fetchVehicleReplacements,
  fetchVehicleServiceKit,
  formatKm,
  getLocalMileageFallback,
  getMaintenancePartsForVehicle,
  getTodayIso,
  isPureEvVehicle,
  runVehicleAiDiagnosis,
  searchObdDtcs,
  selectCustomerVehicle,
  setLocalMileageFallback,
  type CustomerVehicle,
  type JobCardRecord,
  type MaintenancePartKey,
  type ObdDtcEntry,
  type ObdDtcRecord,
  type PartReplacementRecord,
  type ReplacementStatus,
  type VehicleAiDiagnosis,
  type VehicleObdScanLog,
  type VehicleServiceKit,
} from '@/services/vehicleMaintenance';

type HistoryTab = 'service' | 'obd';

function formatShortDate(raw?: string | null): string {
  if (!raw) return 'Not recorded';
  const parsed = new Date(raw.length === 10 ? `${raw}T00:00:00` : raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatDateTime(raw?: string | null): string {
  if (!raw) return '';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatLkr(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString('en-US')}`;
}

function statusPillClasses(status: ReplacementStatus): {
  badge: string;
  bar: string;
  label: string;
} {
  if (status === 'overdue') {
    return {
      badge: 'bg-rose-50 text-rose-700 border-rose-200',
      bar: 'bg-rose-600',
      label: 'OVERDUE',
    };
  }
  if (status === 'due_soon') {
    return {
      badge: 'bg-amber-50 text-amber-800 border-amber-200',
      bar: 'bg-amber-500',
      label: 'DUE SOON',
    };
  }
  return {
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    bar: 'bg-emerald-600',
    label: 'OK',
  };
}

function jobStatusClasses(status: string): string {
  const s = status.toLowerCase();
  if (s === 'completed') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (s === 'cancelled') return 'bg-slate-100 text-slate-600 border-slate-200';
  if (s === 'scheduled') return 'bg-sky-50 text-sky-700 border-sky-200';
  return 'bg-amber-50 text-amber-800 border-amber-200';
}

const LAST_SELECTED_VEHICLE_KEY = 'logivis_profile_last_vehicle_id_v1';

function readLastSelectedVehicleId(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LAST_SELECTED_VEHICLE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeLastSelectedVehicleId(id: number | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (id !== null && Number.isInteger(id) && id > 0) {
      window.localStorage.setItem(LAST_SELECTED_VEHICLE_KEY, String(id));
    } else {
      window.localStorage.removeItem(LAST_SELECTED_VEHICLE_KEY);
    }
  } catch {
    // Ignore storage errors (private browsing / quota)
  }
}

export default function VehiclesPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { dispatch: cartDispatch } = useCart();
  const { selectedVehicle: shopVehicle, setSelectedVehicle: setShopVehicle } = useSelectedVehicle();
  const shopVehicleRef = React.useRef(shopVehicle);
  shopVehicleRef.current = shopVehicle;

  const [vehicles, setVehicles] = useState<CustomerVehicle[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [vehicleDropdownOpen, setVehicleDropdownOpen] = useState(false);
  const vehicleDropdownRef = React.useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshingDetail, setRefreshingDetail] = useState(false);

  // Per-vehicle records
  const [replacements, setReplacements] = useState<PartReplacementRecord[]>([]);
  const [obdLogs, setObdLogs] = useState<VehicleObdScanLog[]>([]);
  const [jobCards, setJobCards] = useState<JobCardRecord[]>([]);
  const [activeTab, setActiveTab] = useState<HistoryTab>('service');

  // Vehicle Add/Edit modal
  const [pickerOpen, setPickerOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<CustomerVehicle | null>(null);
  const [savingVehicle, setSavingVehicle] = useState(false);

  // Delete confirmation modal
  const [deletingVehicle, setDeletingVehicle] = useState<CustomerVehicle | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  // Odometer update modal
  const [mileageModalOpen, setMileageModalOpen] = useState(false);
  const [currentKmInput, setCurrentKmInput] = useState('');
  const [initialKmInput, setInitialKmInput] = useState('');
  const [savingMileage, setSavingMileage] = useState(false);

  // Log Part Replacement modal
  const [replacementModalOpen, setReplacementModalOpen] = useState(false);
  const [partKey, setPartKey] = useState<MaintenancePartKey>('engine_oil');
  const [replacedKmInput, setReplacedKmInput] = useState('');
  const [intervalKmInput, setIntervalKmInput] = useState('5000');
  const [replacedDateInput, setReplacedDateInput] = useState(getTodayIso());
  const [replacementNotes, setReplacementNotes] = useState('');
  const [savingReplacement, setSavingReplacement] = useState(false);

  // Log OBD-II Scan modal
  const [obdModalOpen, setObdModalOpen] = useState(false);
  const [obdAdapter, setObdAdapter] = useState('Konnwei BT 5.0');
  const [obdProtocol, setObdProtocol] = useState('ISO 15765-4 CAN');
  const [obdMileageInput, setObdMileageInput] = useState('');
  const [obdDtcInput, setObdDtcInput] = useState('');
  const [obdNotes, setObdNotes] = useState('');
  const [savingObd, setSavingObd] = useState(false);

  // Live OBD-II DTC Database Lookup (18,600+ SAE J2012 + OEM codes)
  const [dtcSearch, setDtcSearch] = useState('');
  const [dtcCategory, setDtcCategory] = useState<string>('');
  const [dtcResults, setDtcResults] = useState<ObdDtcRecord[]>([]);
  const [dtcTotal, setDtcTotal] = useState<number>(0);
  const [dtcSearching, setDtcSearching] = useState(false);

  // Recommended Service Kit & Gemini AI Vehicle Health Assistant
  const [serviceKit, setServiceKit] = useState<VehicleServiceKit | null>(null);
  const [aiDiagnosis, setAiDiagnosis] = useState<VehicleAiDiagnosis | null>(null);
  const [diagnosingAi, setDiagnosingAi] = useState(false);

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === selectedId) || vehicles[0] || null,
    [vehicles, selectedId]
  );

  // Close custom vehicle dropdown on outside click or Escape key
  useEffect(() => {
    if (!vehicleDropdownOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        vehicleDropdownRef.current &&
        !vehicleDropdownRef.current.contains(e.target as Node)
      ) {
        setVehicleDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVehicleDropdownOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [vehicleDropdownOpen]);

  // Keep localStorage mirrored as an instant fallback alongside the database
  useEffect(() => {
    if (selectedId !== null) {
      writeLastSelectedVehicleId(selectedId);
    } else if (!loading && vehicles.length === 0) {
      writeLastSelectedVehicleId(null);
    }
  }, [selectedId, loading, vehicles.length]);

  const handleSelectVehicle = useCallback((vehicleId: number) => {
    setSelectedId(vehicleId);
    setVehicleDropdownOpen(false);
    writeLastSelectedVehicleId(vehicleId);
    setVehicles((prev) =>
      prev.map((v) => ({ ...v, is_selected: v.id === vehicleId }))
    );
    // Persist active vehicle selection to Postgres so it syncs across devices
    selectCustomerVehicle(vehicleId).catch(() => {});
  }, []);

  const hydrateMileage = useCallback((v: CustomerVehicle): CustomerVehicle => {
    const fallback = getLocalMileageFallback(v.id);
    return {
      ...v,
      initial_mileage_km: v.initial_mileage_km ?? fallback.initialKm,
      current_mileage_km: v.current_mileage_km ?? fallback.currentKm,
    };
  }, []);

  const fetchVehicles = useCallback(async (preserveId?: number | null) => {
    try {
      const response = await api.get<CustomerVehicle[]>('/customer-dashboard/vehicles/');
      const list = (Array.isArray(response.data) ? response.data : []).map(hydrateMileage);
      setVehicles(list);
      const dbSelectedId = list.find((v) => v.is_selected)?.id ?? null;
      const savedId = readLastSelectedVehicleId();
      const activeShopVeh = shopVehicleRef.current;
      setSelectedId((prev) => {
        const candidates = [preserveId, prev, dbSelectedId, savedId];
        for (const candidate of candidates) {
          if (candidate && list.some((v) => v.id === candidate)) {
            return candidate;
          }
        }
        // Fallback: if a vehicle is active in Fitment Finder context, match it
        if (activeShopVeh?.brand) {
          const bLow = activeShopVeh.brand.toLowerCase();
          const mLow = (activeShopVeh.model || '').split('(')[0].trim().toLowerCase();
          const matched = list.find(
            (v) =>
              v.make.toLowerCase() === bLow &&
              (!mLow || v.model.toLowerCase().includes(mLow))
          );
          if (matched) return matched.id;
        }
        return list[0]?.id ?? null;
      });
    } catch {
      toast.error('Failed to load vehicles');
    } finally {
      setLoading(false);
    }
  }, [hydrateMileage]);

  const fetchSelectedVehicleData = useCallback(async (vehicleId: number) => {
    setRefreshingDetail(true);
    setAiDiagnosis(null);
    try {
      const [repRes, obdRes, histRes, kitRes] = await Promise.allSettled([
        fetchVehicleReplacements(vehicleId),
        fetchVehicleObdLogs(vehicleId),
        api.get<{ vehicle: CustomerVehicle; jobs: JobCardRecord[] }>(
          `/customer-dashboard/${vehicleId}/history/`
        ),
        fetchVehicleServiceKit(vehicleId),
      ]);

      setReplacements(repRes.status === 'fulfilled' ? repRes.value : []);
      setObdLogs(obdRes.status === 'fulfilled' ? obdRes.value : []);
      setJobCards(
        histRes.status === 'fulfilled' && Array.isArray(histRes.value.data?.jobs)
          ? histRes.value.data.jobs
          : []
      );
      setServiceKit(kitRes.status === 'fulfilled' ? kitRes.value : null);
    } finally {
      setRefreshingDetail(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      fetchVehicles();
    } else {
      setLoading(false);
    }
  }, [isAuthenticated, fetchVehicles]);

  useEffect(() => {
    if (selectedVehicle?.id) {
      fetchSelectedVehicleData(selectedVehicle.id);
    } else {
      setReplacements([]);
      setObdLogs([]);
      setJobCards([]);
      setServiceKit(null);
      setAiDiagnosis(null);
    }
  }, [selectedVehicle?.id, fetchSelectedVehicleData]);

  const currentKm = selectedVehicle?.current_mileage_km ?? null;
  const initialKm = selectedVehicle?.initial_mileage_km ?? null;

  const trackers = useMemo(
    () => buildVehicleTrackers(replacements, currentKm),
    [replacements, currentKm]
  );

  const trackerCounts = useMemo(() => {
    let overdue = 0;
    let dueSoon = 0;
    let ok = 0;
    for (const t of trackers) {
      if (t.status === 'overdue') overdue += 1;
      else if (t.status === 'due_soon') dueSoon += 1;
      else ok += 1;
    }
    return { overdue, dueSoon, ok };
  }, [trackers]);

  // Add / Edit vehicle
  const handleVehicleSubmit = async (payload: VehicleFormPayload) => {
    setSavingVehicle(true);
    try {
      if (editingVehicle) {
        const res = await api.patch<CustomerVehicle>(
          `/customer-dashboard/vehicles/${editingVehicle.id}/`,
          payload
        );
        const updated = hydrateMileage({
          ...res.data,
          initial_mileage_km: res.data.initial_mileage_km ?? payload.initial_mileage_km,
          current_mileage_km: res.data.current_mileage_km ?? payload.current_mileage_km,
        });
        setLocalMileageFallback(
          updated.id,
          updated.initial_mileage_km ?? null,
          updated.current_mileage_km ?? null
        );
        setVehicles((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
        setSelectedId(updated.id);
        toast.success('Vehicle updated');
      } else {
        const res = await api.post<CustomerVehicle>('/customer-dashboard/vehicles/', payload);
        const created = hydrateMileage({
          ...res.data,
          initial_mileage_km: res.data.initial_mileage_km ?? payload.initial_mileage_km,
          current_mileage_km: res.data.current_mileage_km ?? payload.current_mileage_km,
        });
        setLocalMileageFallback(
          created.id,
          created.initial_mileage_km ?? null,
          created.current_mileage_km ?? null
        );
        setVehicles((prev) => [created, ...prev]);
        setSelectedId(created.id);
        toast.success('Vehicle added to your garage');
      }
      setPickerOpen(false);
      setEditingVehicle(null);
    } catch (err: any) {
      const d = err?.response?.data?.details || err?.response?.data;
      toast.error(
        d?.license_plate?.[0] || d?.detail || d?.error || 'Failed to save vehicle'
      );
    } finally {
      setSavingVehicle(false);
    }
  };

  // Delete vehicle
  const handleConfirmDelete = async () => {
    if (!deletingVehicle) return;
    setDeletingBusy(true);
    try {
      await api.delete(`/customer-dashboard/vehicles/${deletingVehicle.id}/`);
      const nextList = vehicles.filter((v) => v.id !== deletingVehicle.id);
      setVehicles(nextList);
      setSelectedId(nextList[0]?.id ?? null);
      setDeletingVehicle(null);
      toast.success('Vehicle removed from your garage');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to delete vehicle');
    } finally {
      setDeletingBusy(false);
    }
  };

  // Update odometer
  const openMileageModal = () => {
    if (!selectedVehicle) return;
    setCurrentKmInput(currentKm !== null ? String(currentKm) : '');
    setInitialKmInput(initialKm !== null ? String(initialKm) : '');
    setMileageModalOpen(true);
  };

  const handleSaveMileage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehicle) return;
    const parsedCurrent = currentKmInput.trim() ? Number(currentKmInput.replace(/,/g, '')) : null;
    const parsedInitial = initialKmInput.trim() ? Number(initialKmInput.replace(/,/g, '')) : null;

    if (parsedCurrent === null || !Number.isFinite(parsedCurrent) || parsedCurrent < 0) {
      toast.error('Please enter a valid current odometer reading in km.');
      return;
    }
    if (parsedInitial !== null && (!Number.isFinite(parsedInitial) || parsedInitial < 0)) {
      toast.error('Initial odometer reading must be a valid positive number.');
      return;
    }

    const cleanCurrent = Math.round(parsedCurrent);
    const cleanInitial = parsedInitial !== null ? Math.round(parsedInitial) : initialKm ?? cleanCurrent;

    setSavingMileage(true);
    try {
      const res = await api.patch<CustomerVehicle>(
        `/customer-dashboard/vehicles/${selectedVehicle.id}/`,
        {
          current_mileage_km: cleanCurrent,
          initial_mileage_km: cleanInitial,
        }
      );
      setLocalMileageFallback(selectedVehicle.id, cleanInitial, cleanCurrent);
      setVehicles((prev) =>
        prev.map((v) =>
          v.id === selectedVehicle.id
            ? {
                ...v,
                ...res.data,
                initial_mileage_km: cleanInitial,
                current_mileage_km: cleanCurrent,
              }
            : v
        )
      );
      setMileageModalOpen(false);
      toast.success(`Odometer updated to ${formatKm(cleanCurrent)}`);
    } catch {
      // Save locally even if PATCH mileage fields aren't deployed yet
      setLocalMileageFallback(selectedVehicle.id, cleanInitial, cleanCurrent);
      setVehicles((prev) =>
        prev.map((v) =>
          v.id === selectedVehicle.id
            ? {
                ...v,
                initial_mileage_km: cleanInitial,
                current_mileage_km: cleanCurrent,
              }
            : v
        )
      );
      setMileageModalOpen(false);
      toast.success(`Odometer updated to ${formatKm(cleanCurrent)}`);
    } finally {
      setSavingMileage(false);
    }
  };

  const vehicleMaintenanceParts = useMemo(
    () => getMaintenancePartsForVehicle(selectedVehicle),
    [selectedVehicle]
  );

  // Open Log Part Replacement modal
  const openReplacementModal = (presetPartKey?: MaintenancePartKey) => {
    const defaultPart = vehicleMaintenanceParts[0] || MAINTENANCE_PARTS[0];
    const spec =
      (presetPartKey
        ? vehicleMaintenanceParts.find((p) => p.key === presetPartKey) ||
          MAINTENANCE_PARTS.find((p) => p.key === presetPartKey)
        : defaultPart) || defaultPart;
    setPartKey(spec.key);
    setIntervalKmInput(String(spec.defaultIntervalKm));
    setReplacedKmInput(currentKm !== null ? String(currentKm) : '');
    setReplacedDateInput(getTodayIso());
    setReplacementNotes('');
    setReplacementModalOpen(true);
  };

  const handleSelectReplacementPart = (nextKey: MaintenancePartKey) => {
    const spec =
      vehicleMaintenanceParts.find((p) => p.key === nextKey) ||
      MAINTENANCE_PARTS.find((p) => p.key === nextKey);
    setPartKey(nextKey);
    if (spec) {
      setIntervalKmInput(String(spec.defaultIntervalKm));
    }
  };

  const activePartSpec = useMemo(
    () =>
      vehicleMaintenanceParts.find((p) => p.key === partKey) ||
      MAINTENANCE_PARTS.find((p) => p.key === partKey) ||
      vehicleMaintenanceParts[0] ||
      MAINTENANCE_PARTS[0],
    [partKey, vehicleMaintenanceParts]
  );

  const previewNextDueKm = useMemo(() => {
    const atKm = Number(replacedKmInput.replace(/,/g, ''));
    const intKm = Number(intervalKmInput.replace(/,/g, ''));
    if (Number.isFinite(atKm) && atKm >= 0 && Number.isFinite(intKm) && intKm > 0) {
      return Math.round(atKm + intKm);
    }
    return null;
  }, [replacedKmInput, intervalKmInput]);

  const previewNextDueDate = useMemo(
    () => addMonthsIso(replacedDateInput || getTodayIso(), activePartSpec.defaultIntervalMonths),
    [replacedDateInput, activePartSpec.defaultIntervalMonths]
  );

  const handleSaveReplacement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehicle) return;

    const atKm = Number(replacedKmInput.replace(/,/g, '').trim());
    const intKm = Number(intervalKmInput.replace(/,/g, '').trim());
    if (!Number.isFinite(atKm) || atKm < 0) {
      toast.error('Please enter the mileage (km) when this part was replaced.');
      return;
    }
    if (!Number.isFinite(intKm) || intKm <= 0) {
      toast.error('Please enter a valid next replacement interval in km.');
      return;
    }

    const cleanAtKm = Math.round(atKm);
    const cleanInterval = Math.round(intKm);
    const nextDueKm = cleanAtKm + cleanInterval;
    const repDate = replacedDateInput || getTodayIso();
    const nextDueDate = addMonthsIso(repDate, activePartSpec.defaultIntervalMonths);

    setSavingReplacement(true);
    try {
      const created = await createVehicleReplacement(selectedVehicle.id, {
        part_key: activePartSpec.key,
        part_label: activePartSpec.label,
        replaced_at_km: cleanAtKm,
        interval_km: cleanInterval,
        next_due_km: nextDueKm,
        replaced_date: repDate,
        next_due_date: nextDueDate,
        notes: replacementNotes.trim(),
      });

      setReplacements((prev) => [created, ...prev]);

      // Advance vehicle odometer & last_service_date in state if newer/higher
      const nextCurrentKm =
        currentKm === null || cleanAtKm > currentKm ? cleanAtKm : currentKm;
      const nextInitialKm = initialKm ?? cleanAtKm;
      setLocalMileageFallback(selectedVehicle.id, nextInitialKm, nextCurrentKm);
      setVehicles((prev) =>
        prev.map((v) =>
          v.id === selectedVehicle.id
            ? {
                ...v,
                initial_mileage_km: nextInitialKm,
                current_mileage_km: nextCurrentKm,
                last_service_date:
                  !v.last_service_date || repDate > v.last_service_date
                    ? repDate
                    : v.last_service_date,
              }
            : v
        )
      );

      setReplacementModalOpen(false);
      setActiveTab('service');
      toast.success(
        `${activePartSpec.label} logged — next due at ${formatKm(nextDueKm)}`
      );
    } catch {
      toast.error('Failed to save part replacement');
    } finally {
      setSavingReplacement(false);
    }
  };

  const handleDeleteReplacement = async (record: PartReplacementRecord) => {
    if (!selectedVehicle) return;
    try {
      await deleteVehicleReplacement(selectedVehicle.id, record.id);
      setReplacements((prev) => prev.filter((r) => String(r.id) !== String(record.id)));
      toast.success('Replacement record deleted');
    } catch {
      toast.error('Failed to delete replacement record');
    }
  };

  // OBD-II Scan Log creation/deletion
  const openObdModal = () => {
    setObdAdapter('Konnwei BT 5.0');
    setObdProtocol('ISO 15765-4 CAN');
    setObdMileageInput(currentKm !== null ? String(currentKm) : '');
    setObdDtcInput('');
    setObdNotes('');
    setObdModalOpen(true);
  };

  const handleSearchDtcs = useCallback(
    async (query: string, category: string) => {
      const trimmed = query.trim();
      if (!trimmed && !category) {
        setDtcResults([]);
        setDtcTotal(0);
        return;
      }
      setDtcSearching(true);
      try {
        const res = await searchObdDtcs({
          search: trimmed || undefined,
          category: category || undefined,
          page: 1,
          page_size: 12,
        });
        setDtcResults(res.results);
        setDtcTotal(res.count);
      } catch {
        setDtcResults([]);
        setDtcTotal(0);
      } finally {
        setDtcSearching(false);
      }
    },
    []
  );

  const handleSaveObdLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehicle) return;

    const rawCodes = obdDtcInput
      .split(/[\s,;]+/)
      .map((c) => c.trim().toUpperCase())
      .filter(Boolean);

    const parsedKm = obdMileageInput.trim()
      ? Number(obdMileageInput.replace(/,/g, ''))
      : null;

    setSavingObd(true);
    try {
      const resolvedMap =
        rawCodes.length > 0
          ? await batchLookupObdDtcs(rawCodes, selectedVehicle.make)
          : {};

      const dtcCodes: ObdDtcEntry[] = rawCodes.map((code) => {
        const hit = resolvedMap[code];
        return {
          code,
          description: hit?.title || undefined,
          severity:
            hit?.severity ||
            (code.startsWith('P0') || code.startsWith('P2') ? 'warning' : 'info'),
        };
      });

      const created = await createVehicleObdLog(selectedVehicle.id, {
        adapter_name: obdAdapter.trim() || 'OBD-II Scanner',
        protocol: obdProtocol.trim(),
        mileage_km:
          parsedKm !== null && Number.isFinite(parsedKm) && parsedKm >= 0
            ? Math.round(parsedKm)
            : null,
        dtc_codes: dtcCodes,
        notes: obdNotes.trim(),
      });
      setObdLogs((prev) => [created, ...prev]);
      setObdModalOpen(false);
      setActiveTab('obd');
      toast.success('OBD-II scan report saved');
    } catch {
      toast.error('Failed to save OBD-II scan log');
    } finally {
      setSavingObd(false);
    }
  };

  const handleDeleteObdLog = async (log: VehicleObdScanLog) => {
    if (!selectedVehicle) return;
    try {
      await deleteVehicleObdLog(selectedVehicle.id, log.id);
      setObdLogs((prev) => prev.filter((item) => String(item.id) !== String(log.id)));
      toast.success('OBD-II scan log deleted');
    } catch {
      toast.error('Failed to delete OBD-II scan log');
    }
  };

  const handleShopMatchingParts = (partQuery?: string) => {
    if (!selectedVehicle) return;
    setShopVehicle({
      brand: selectedVehicle.make,
      model: selectedVehicle.model,
      year: String(selectedVehicle.year),
      chassisCode: selectedVehicle.vin_number || undefined,
    });
    const params = new URLSearchParams();
    if (partQuery) params.set('query', partQuery);
    params.set('brand', selectedVehicle.make);
    params.set('model', selectedVehicle.model);
    router.push(`/shop?${params.toString()}`);
  };

  const handleAddServiceKitToCart = () => {
    if (!serviceKit || serviceKit.items.length === 0) return;
    for (const item of serviceKit.items) {
      cartDispatch({
        type: 'ADD_TO_CART',
        payload: {
          id: item.id,
          name: item.title,
          slug: item.slug,
          price: item.price_lkr,
          quantity: 1,
          image: getPublicImageUrl('products', item.id, item.image || ''),
        },
      });
    }
    if (serviceKit.promo_code) {
      cartDispatch({
        type: 'SET_PROMO_CODE',
        payload: { promoCode: serviceKit.promo_code },
      });
    }
    toast.success(
      `Added ${serviceKit.items.length} service kit parts to cart${
        serviceKit.promo_code ? ` with ${serviceKit.promo_code} (10% off)` : ''
      }!`
    );
  };

  const handleRunAiDiagnosis = async () => {
    if (!selectedVehicle) return;
    setDiagnosingAi(true);
    try {
      const result = await runVehicleAiDiagnosis(selectedVehicle.id);
      setAiDiagnosis(result);
    } catch {
      toast.error('Unable to run Logivis AI diagnosis right now. Please try again.');
    } finally {
      setDiagnosingAi(false);
    }
  };

  const whatsappFitmentUrl = useMemo(() => {
    if (!selectedVehicle) return '#';
    const rawNum = LOGIVIS_BRAND.whatsappNumber.replace(/\D/g, '');
    const msg = encodeURIComponent(
      `Hi Logivis! I need genuine maintenance parts fitment help for my ${selectedVehicle.year} ${selectedVehicle.make} ${selectedVehicle.model} (Plate: ${selectedVehicle.license_plate}${
        selectedVehicle.vin_number ? `, Chassis/VIN: ${selectedVehicle.vin_number}` : ''
      }${currentKm !== null ? `, Odometer: ${formatKm(currentKm)}` : ''}).`
    );
    return `https://wa.me/${rawNum}?text=${msg}`;
  }, [selectedVehicle, currentKm]);

  if (loading) return <LoadingScreen />;

  return (
    <div className="max-w-6xl mx-auto pb-12 space-y-6">
      <ProfileBreadcrumbs />

      {/* Top Header + Vehicle Dropdown Selector */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C2002F] mb-1">
              <Car className="w-4 h-4" />
              Logivis Smart Garage
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Vehicle Management
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Track odometer mileage, part replacements, next service intervals, and OBD-II diagnostic logs.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {vehicles.length > 0 && selectedVehicle && (
              <div
                ref={vehicleDropdownRef}
                className="relative min-w-[270px] sm:min-w-[320px]"
              >
                <button
                  type="button"
                  id="vehicle-selector"
                  aria-haspopup="listbox"
                  aria-expanded={vehicleDropdownOpen}
                  onClick={() => setVehicleDropdownOpen((prev) => !prev)}
                  className={`w-full flex items-center gap-3 rounded-2xl border bg-white px-3.5 py-2.5 text-left transition-all shadow-sm ${
                    vehicleDropdownOpen
                      ? 'border-[#C2002F] ring-4 ring-[#C2002F]/10 shadow-md'
                      : 'border-slate-200/90 hover:border-slate-300 hover:shadow-md'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                      isPureEvVehicle(selectedVehicle)
                        ? 'bg-emerald-50 border-emerald-200/80 text-emerald-600'
                        : 'bg-rose-50/80 border-rose-200/70 text-[#C2002F]'
                    }`}
                  >
                    {isPureEvVehicle(selectedVehicle) ? (
                      <Zap className="w-5 h-5" />
                    ) : (
                      <Car className="w-5 h-5" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[13.5px] font-extrabold text-slate-900 truncate">
                        {selectedVehicle.year} {selectedVehicle.make} {selectedVehicle.model}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-900 text-white font-mono text-[10px] font-bold tracking-wider">
                        {selectedVehicle.license_plate}
                      </span>
                      {isPureEvVehicle(selectedVehicle) && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold">
                          EV
                        </span>
                      )}
                      {selectedVehicle.current_mileage_km !== null &&
                        selectedVehicle.current_mileage_km !== undefined && (
                          <span className="text-[11px] font-semibold text-slate-500">
                            {formatKm(selectedVehicle.current_mileage_km)}
                          </span>
                        )}
                    </div>
                  </div>

                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                      vehicleDropdownOpen ? 'rotate-180 text-[#C2002F]' : ''
                    }`}
                  />
                </button>

                {vehicleDropdownOpen && (
                  <div
                    role="listbox"
                    aria-label="Select Vehicle"
                    className="absolute right-0 left-0 sm:left-auto sm:min-w-[340px] mt-2 z-50 rounded-2xl bg-white border border-slate-200/90 shadow-2xl shadow-slate-900/15 overflow-hidden"
                  >
                    <div className="px-4 py-2.5 bg-slate-50/90 border-b border-slate-100 flex items-center justify-between">
                      <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500">
                        My Garage · {vehicles.length} {vehicles.length === 1 ? 'Vehicle' : 'Vehicles'}
                      </span>
                      <span className="text-[10.5px] font-semibold text-slate-400">
                        Synced to account
                      </span>
                    </div>

                    <div className="max-h-72 overflow-y-auto p-2 space-y-1">
                      {vehicles.map((v) => {
                        const isActive = v.id === selectedVehicle.id;
                        const vIsEv = isPureEvVehicle(v);
                        return (
                          <button
                            key={v.id}
                            type="button"
                            role="option"
                            aria-selected={isActive}
                            onClick={() => handleSelectVehicle(v.id)}
                            className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all border ${
                              isActive
                                ? 'bg-rose-50/75 border-rose-200/90 shadow-sm'
                                : 'bg-white border-transparent hover:bg-slate-50 hover:border-slate-200/70'
                            }`}
                          >
                            <div
                              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                                isActive
                                  ? 'bg-[#C2002F] border-[#C2002F] text-white'
                                  : vIsEv
                                    ? 'bg-emerald-50 border-emerald-200/80 text-emerald-600'
                                    : 'bg-slate-100 border-slate-200 text-slate-600'
                              }`}
                            >
                              {vIsEv ? <Zap className="w-4 h-4" /> : <Car className="w-4 h-4" />}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`text-sm font-extrabold truncate ${
                                    isActive ? 'text-slate-900' : 'text-slate-800'
                                  }`}
                                >
                                  {v.year} {v.make} {v.model}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-900 text-white font-mono text-[10px] font-bold tracking-wider">
                                  {v.license_plate}
                                </span>
                                {vIsEv && (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold">
                                    EV
                                  </span>
                                )}
                                {v.current_mileage_km !== null &&
                                  v.current_mileage_km !== undefined && (
                                    <span className="text-[11px] font-semibold text-slate-500">
                                      {formatKm(v.current_mileage_km)}
                                    </span>
                                  )}
                              </div>
                            </div>

                            {isActive && (
                              <CheckCircle2 className="w-5 h-5 text-[#C2002F] shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="p-2 border-t border-slate-100 bg-slate-50/70">
                      <button
                        type="button"
                        onClick={() => {
                          setVehicleDropdownOpen(false);
                          setEditingVehicle(null);
                          setPickerOpen(true);
                        }}
                        className="w-full flex items-center justify-center gap-1.5 rounded-xl py-2 px-3 text-xs font-extrabold text-[#C2002F] hover:bg-rose-50 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Another Vehicle
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setEditingVehicle(null);
                setPickerOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 bg-[#C2002F] hover:bg-[#A00027] text-white px-5 py-3 rounded-xl font-bold text-sm transition-colors shadow-sm whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add Vehicle
            </button>
          </div>
        </div>
      </div>

      {/* Empty Garage State */}
      {!selectedVehicle ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-10 sm:p-14 text-center flex flex-col items-center">
          <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center mb-4">
            <Car className="w-8 h-8 text-[#C2002F]" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">No Vehicles in Your Garage Yet</h2>
          <p className="text-sm text-slate-500 max-w-md mt-2">
            Add your Sri Lankan vehicle in 3 quick taps (Brand → Model → Plate &amp; Mileage) to unlock automatic next-replacement alerts, service history, and OBD-II scan tracking.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingVehicle(null);
              setPickerOpen(true);
            }}
            className="mt-6 inline-flex items-center gap-2 bg-[#C2002F] hover:bg-[#A00027] text-white px-6 py-3 rounded-xl font-bold text-sm transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add Your First Vehicle
          </button>
        </div>
      ) : (
        <>
          {/* Selected Vehicle Management Card */}
          <div className="bg-slate-900 text-white rounded-2xl shadow-lg overflow-hidden">
            <div className="p-6 sm:p-7">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center px-3 py-1 rounded-lg bg-white/10 border border-white/15 font-mono text-sm font-extrabold tracking-wider text-white">
                      {selectedVehicle.license_plate}
                    </span>
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#C2002F]/20 border border-[#C2002F]/40 text-xs font-bold text-rose-200">
                      {selectedVehicle.year}
                    </span>
                    {selectedVehicle.vin_number && (
                      <span className="text-xs font-mono text-slate-300 bg-white/5 px-2.5 py-1 rounded-lg border border-white/10">
                        Chassis / VIN: {selectedVehicle.vin_number}
                      </span>
                    )}
                  </div>

                  <h2 className="text-2xl sm:text-3xl font-black tracking-tight mt-3">
                    {selectedVehicle.make} {selectedVehicle.model}
                  </h2>

                  <p className="text-xs text-slate-400 mt-1.5 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    Last Service: {formatShortDate(selectedVehicle.last_service_date)}
                  </p>
                </div>

                {/* Edit / Delete CRUD */}
                <div className="flex items-center gap-2 self-start">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingVehicle(selectedVehicle);
                      setPickerOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingVehicle(selectedVehicle)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-xs font-bold text-rose-200 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>

              {/* Odometer Bar */}
              <div className="mt-6 rounded-xl bg-white/5 border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="grid grid-cols-2 sm:flex sm:items-center gap-6">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <Gauge className="w-3.5 h-3.5 text-[#FF4D6D]" />
                      Current Odometer
                    </p>
                    <p className="text-xl sm:text-2xl font-black text-white mt-0.5">
                      {formatKm(currentKm)}
                    </p>
                  </div>

                  <div className="sm:border-l sm:border-white/10 sm:pl-6">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Initial Mileage
                    </p>
                    <p className="text-base sm:text-lg font-bold text-slate-200 mt-1">
                      {formatKm(initialKm)}
                    </p>
                  </div>

                  {currentKm !== null && initialKm !== null && currentKm >= initialKm && (
                    <div className="hidden md:block border-l border-white/10 pl-6">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Tracked Distance
                      </p>
                      <p className="text-base font-bold text-emerald-300 mt-1">
                        +{formatKm(currentKm - initialKm)}
                      </p>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={openMileageModal}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-extrabold transition-colors whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Update km
                </button>
              </div>

              {/* 4 Quick Actions */}
              <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={() => openReplacementModal('engine_oil')}
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#C2002F] hover:bg-[#A00027] text-white text-xs sm:text-sm font-bold transition-colors"
                >
                  <Wrench className="w-4 h-4" />
                  Log Replacement
                </button>

                <button
                  type="button"
                  onClick={() => handleShopMatchingParts()}
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs sm:text-sm font-bold transition-colors"
                >
                  <ShoppingBag className="w-4 h-4" />
                  Matching Parts
                </button>

                <Link
                  href={`/profile/vehicles/${selectedVehicle.id}/scheduled`}
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs sm:text-sm font-bold transition-colors"
                >
                  <CalendarClock className="w-4 h-4" />
                  Scheduled Services
                </Link>

                <a
                  href={whatsappFitmentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600/90 hover:bg-emerald-600 text-white text-xs sm:text-sm font-bold transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Fitment Help
                </a>
              </div>
            </div>
          </div>

          {/* Next Replacement Tracker Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Wrench className="w-5 h-5 text-[#C2002F]" />
                  Next Replacement Tracker
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Log oil, filters, CVT fluid, spark plugs, or brake pad replacements to track your next due km &amp; date automatically.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {trackers.length > 0 && (
                  <>
                    {trackerCounts.overdue > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {trackerCounts.overdue} Overdue
                      </span>
                    )}
                    {trackerCounts.dueSoon > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                        <Clock className="w-3.5 h-3.5" />
                        {trackerCounts.dueSoon} Due Soon
                      </span>
                    )}
                    {trackerCounts.ok > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {trackerCounts.ok} OK
                      </span>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={() => openReplacementModal('engine_oil')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Log Part
                </button>
              </div>
            </div>

            {trackers.length === 0 ? (
              <div className="py-6 space-y-4">
                <p className="text-sm text-slate-600">
                  No part replacements recorded for this vehicle yet. Select a part below to log its last replacement mileage and start tracking:
                </p>
                <div className="flex flex-wrap gap-2">
                  {vehicleMaintenanceParts.map((part) => (
                    <button
                      key={part.key}
                      type="button"
                      onClick={() => openReplacementModal(part.key)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:border-[#C2002F] hover:bg-rose-50/40 text-xs font-bold text-slate-800 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#C2002F]" />
                      {part.label}
                      <span className="text-[11px] font-medium text-slate-400">
                        ({(part.defaultIntervalKm / 1000).toFixed(0)}k km)
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                {trackers.map(({ spec, latest, kmRemaining, progressPct, status }) => {
                  const pill = statusPillClasses(status);
                  return (
                    <div
                      key={spec.key}
                      className="rounded-xl border border-slate-200/90 p-4 hover:border-slate-300 transition-colors flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-extrabold text-slate-900 text-sm">
                              {spec.label}
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Replaced at <strong className="text-slate-700">{formatKm(latest.replaced_at_km)}</strong> on {formatShortDate(latest.replaced_date)}
                            </p>
                          </div>
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${pill.badge}`}
                          >
                            {pill.label}
                          </span>
                        </div>

                        {/* Progress Bar */}
                        <div className="mt-3">
                          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${pill.bar}`}
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-xs">
                            <span className="text-slate-600">
                              Next due: <strong className="text-slate-900">{formatKm(latest.next_due_km)}</strong>
                              {latest.next_due_date ? ` · ${formatShortDate(latest.next_due_date)}` : ''}
                            </span>
                            {kmRemaining !== null && (
                              <span
                                className={`font-bold ${
                                  kmRemaining <= 0
                                    ? 'text-rose-600'
                                    : status === 'due_soon'
                                      ? 'text-amber-700'
                                      : 'text-emerald-700'
                                }`}
                              >
                                {kmRemaining <= 0
                                  ? `${Math.abs(kmRemaining).toLocaleString('en-US')} km overdue`
                                  : `${kmRemaining.toLocaleString('en-US')} km left`}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-400 truncate">
                          {latest.notes ? latest.notes : `Interval: ${formatKm(latest.interval_km)}`}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => openReplacementModal(spec.key)}
                            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
                          >
                            Update
                          </button>
                          <button
                            type="button"
                            onClick={() => handleShopMatchingParts(spec.shopQuery)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-[#C2002F] text-xs font-bold transition-colors"
                          >
                            <ShoppingBag className="w-3 h-3" />
                            Shop
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recommended Vehicle-Specific Service Kit (COMBO10) */}
          {serviceKit && serviceKit.items.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#C2002F]">
                    <Package className="w-3.5 h-3.5" />
                    Smart Courier Maintenance Bundle
                  </div>
                  <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">
                    {serviceKit.kit_name}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    In-stock genuine parts matched to your {serviceKit.vehicle_label}
                    {serviceKit.free_shipping_unlocked ? ' · Free Island-Wide Courier Unlocked' : ''}.
                  </p>
                </div>

                {serviceKit.promo_code && (
                  <span className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold">
                    Save {serviceKit.discount_percent}% ({formatLkr(serviceKit.savings_lkr)}) · {serviceKit.promo_code}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {serviceKit.items.map((item) => (
                  <Link
                    key={item.id}
                    href={`/shop/${item.slug}`}
                    className="rounded-xl border border-slate-200 hover:border-[#C2002F] p-3.5 flex flex-col justify-between gap-2 transition-colors"
                  >
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                        {item.slot}
                      </span>
                      <p className="text-xs font-bold text-slate-900 mt-1.5 line-clamp-2">
                        {item.title}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400 mt-0.5">{item.sku}</p>
                    </div>
                    <p className="text-sm font-black text-slate-900">
                      {formatLkr(item.price_lkr)}
                    </p>
                  </Link>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-xs font-bold text-slate-500">Kit Total:</span>
                  <span className="text-xl font-black text-slate-900">
                    {formatLkr(serviceKit.bundle_total_lkr)}
                  </span>
                  {serviceKit.savings_lkr > 0 && (
                    <span className="text-xs font-semibold text-slate-400 line-through">
                      {formatLkr(serviceKit.regular_total_lkr)}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleAddServiceKitToCart}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#C2002F] hover:bg-[#A00027] text-white text-sm font-extrabold transition-colors shadow-sm"
                >
                  <ShoppingBag className="w-4 h-4" />
                  Add Full Service Kit to Cart
                </button>
              </div>
            </div>
          )}

          {/* Logivis AI Vehicle Health & DTC Assistant */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5 text-amber-300" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    Logivis AI Vehicle Health &amp; DTC Advisor
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Analyzes your {selectedVehicle.year} {selectedVehicle.make} {selectedVehicle.model}, odometer, replacement history, and latest OBD-II DTC scan with Sri Lankan road &amp; hybrid context.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={diagnosingAi}
                onClick={handleRunAiDiagnosis}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                {diagnosingAi ? 'Analyzing Vehicle...' : 'Diagnose with Logivis AI'}
              </button>
            </div>

            {aiDiagnosis && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-extrabold text-slate-900">
                    {aiDiagnosis.headline}
                  </h3>
                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-extrabold uppercase border ${
                      aiDiagnosis.urgency === 'do_not_drive' ||
                      aiDiagnosis.urgency === 'inspect_immediately'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : aiDiagnosis.urgency === 'service_soon'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {aiDiagnosis.urgency.replace(/_/g, ' ')}
                  </span>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed">{aiDiagnosis.summary}</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {aiDiagnosis.likely_causes.length > 0 && (
                    <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 space-y-1.5">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                        Key Findings / Likely Causes
                      </p>
                      <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700">
                        {aiDiagnosis.likely_causes.map((c, idx) => (
                          <li key={idx}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {aiDiagnosis.recommended_checks.length > 0 && (
                    <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 space-y-1.5">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                        Recommended Checks
                      </p>
                      <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700">
                        {aiDiagnosis.recommended_checks.map((c, idx) => (
                          <li key={idx}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {aiDiagnosis.sri_lanka_tips.length > 0 && (
                  <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-3.5">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900 mb-1">
                      Sri Lanka Driving &amp; Maintenance Tips
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-xs text-amber-900/90">
                      {aiDiagnosis.sri_lanka_tips.map((t, idx) => (
                        <li key={idx}>{t}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Single-Row 2-Tab Section: Service History | OBD-II Logs */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            {/* Single-row 2-tab bar — zero horizontal scroll */}
            <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50/70">
              <button
                type="button"
                onClick={() => setActiveTab('service')}
                className={`flex items-center justify-center gap-2 py-4 px-3 text-sm font-extrabold border-b-2 transition-colors ${
                  activeTab === 'service'
                    ? 'border-[#C2002F] text-[#C2002F] bg-white'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Wrench className="w-4 h-4 shrink-0" />
                <span>Service History</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                    activeTab === 'service'
                      ? 'bg-rose-50 text-[#C2002F]'
                      : 'bg-slate-200/80 text-slate-600'
                  }`}
                >
                  {replacements.length + jobCards.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('obd')}
                className={`flex items-center justify-center gap-2 py-4 px-3 text-sm font-extrabold border-b-2 transition-colors ${
                  activeTab === 'obd'
                    ? 'border-[#C2002F] text-[#C2002F] bg-white'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Cpu className="w-4 h-4 shrink-0" />
                <span>OBD-II Logs</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                    activeTab === 'obd'
                      ? 'bg-rose-50 text-[#C2002F]'
                      : 'bg-slate-200/80 text-slate-600'
                  }`}
                >
                  {obdLogs.length}
                </span>
              </button>
            </div>

            <div className="p-5 sm:p-6">
              {refreshingDetail ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  Loading vehicle records...
                </div>
              ) : activeTab === 'service' ? (
                <div className="space-y-6">
                  {/* Part Replacement History */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-700">
                        Part Replacement Logs ({replacements.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() => openReplacementModal('engine_oil')}
                        className="text-xs font-bold text-[#C2002F] hover:underline inline-flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Replacement
                      </button>
                    </div>

                    {replacements.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                        No part replacement entries logged yet.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                        {replacements.map((rec) => (
                          <div
                            key={String(rec.id)}
                            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-slate-900 text-sm">
                                  {rec.part_label}
                                </span>
                                <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                                  @ {formatKm(rec.replaced_at_km)}
                                </span>
                                <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                                  <Calendar className="w-3 h-3" />
                                  {formatShortDate(rec.replaced_date)}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500">
                                Next due at{' '}
                                <strong className="text-slate-800">{formatKm(rec.next_due_km)}</strong>
                                {rec.next_due_date ? ` (${formatShortDate(rec.next_due_date)})` : ''}
                                {rec.notes ? ` · ${rec.notes}` : ''}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleDeleteReplacement(rec)}
                              className="self-end sm:self-center p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              aria-label={`Delete ${rec.part_label} replacement`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Logivis Workshop Job Cards */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-700">
                        Workshop Service Job Cards ({jobCards.length})
                      </h3>
                      <Link
                        href={`/profile/vehicles/${selectedVehicle.id}/history`}
                        className="text-xs font-bold text-slate-600 hover:text-[#C2002F] inline-flex items-center gap-1"
                      >
                        Full Workshop History
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>

                    {jobCards.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                        No Logivis partner workshop job cards recorded for this vehicle yet.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {jobCards.map((job) => {
                          const total =
                            (Number(job.total_labor_cost) || 0) +
                            (Number(job.total_parts_cost) || 0);
                          return (
                            <div
                              key={job.id}
                              className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-slate-900 text-sm">
                                    {job.service_center_name || 'Logivis Partner Workshop'}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold border capitalize ${jobStatusClasses(
                                      job.status
                                    )}`}
                                  >
                                    {job.status.replace('_', ' ')}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-500">
                                  {formatDateTime(job.completed_at || job.scheduled_for || job.created_at)}
                                  {job.services && job.services.length > 0
                                    ? ` · ${job.services.map((s) => s.service_name || 'Service').join(', ')}`
                                    : ''}
                                </p>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="font-extrabold text-slate-900 text-sm">
                                  {formatLkr(total)}
                                </span>
                                <Link
                                  href={`/profile/vehicles/${selectedVehicle.id}/history`}
                                  className="text-xs font-bold text-[#C2002F] hover:underline"
                                >
                                  View
                                </Link>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Tab 2: OBD-II Diagnostic Logs */
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200/80 p-4">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                        <Activity className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          OBD-II Diagnostic History
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Connect a Bluetooth ELM327 / Konnwei BT 5.0 scanner in the Logivis Android App for live ECU scans, or record workshop OBD-II fault code reports here.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={openObdModal}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Log OBD-II Scan
                    </button>
                  </div>

                  {/* Interactive OBD-II DTC Code Lookup (18,600+ SAE J2012 + OEM Codes) */}
                  <div className="rounded-xl border border-slate-200 p-4 space-y-3 bg-white">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                          <Search className="w-4 h-4 text-[#C2002F]" />
                          OBD-II DTC Code Lookup
                        </p>
                        <p className="text-xs text-slate-500">
                          Search 18,600+ generic SAE J2012 &amp; manufacturer codes (P / C / B / U) — e.g. P0A80, P3000, C1201, U0100.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {[
                          { id: '', label: 'All' },
                          { id: 'P', label: 'P · Powertrain' },
                          { id: 'C', label: 'C · Chassis' },
                          { id: 'B', label: 'B · Body' },
                          { id: 'U', label: 'U · Network' },
                        ].map((cat) => (
                          <button
                            key={cat.id || 'all'}
                            type="button"
                            onClick={() => {
                              setDtcCategory(cat.id);
                              handleSearchDtcs(dtcSearch, cat.id);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                              dtcCategory === cat.id
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-400'
                            }`}
                          >
                            {cat.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSearchDtcs(dtcSearch, dtcCategory);
                      }}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={dtcSearch}
                        onChange={(e) => setDtcSearch(e.target.value)}
                        placeholder="Enter DTC code (e.g. P0300, P0A80, C1201, U0100) or keyword (e.g. hybrid, abs, misfire)..."
                        className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                      />
                      <button
                        type="submit"
                        disabled={dtcSearching}
                        className="px-4 py-2.5 rounded-xl bg-[#C2002F] hover:bg-[#A00027] text-white text-xs font-bold transition-colors whitespace-nowrap"
                      >
                        {dtcSearching ? 'Searching...' : 'Look Up'}
                      </button>
                    </form>

                    {dtcResults.length > 0 && (
                      <div className="space-y-2 pt-1">
                        <p className="text-[11px] font-semibold text-slate-500">
                          Showing {dtcResults.length} of {dtcTotal.toLocaleString('en-US')} matching definitions
                        </p>
                        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                          {dtcResults.map((dtc) => (
                            <div key={`${dtc.code}-${dtc.manufacturer}`} className="p-3 space-y-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-slate-900 text-white">
                                    {dtc.code}
                                  </span>
                                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                    {dtc.manufacturer}
                                  </span>
                                  {dtc.system && (
                                    <span className="text-[11px] font-semibold text-slate-500">
                                      {dtc.system}
                                    </span>
                                  )}
                                </div>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                                    dtc.severity === 'critical'
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : dtc.severity === 'info'
                                        ? 'bg-sky-50 text-sky-700 border-sky-200'
                                        : 'bg-amber-50 text-amber-800 border-amber-200'
                                  }`}
                                >
                                  {dtc.severity}
                                </span>
                              </div>
                              <p className="text-sm font-bold text-slate-900">{dtc.title}</p>
                              {dtc.driver_advice && (
                                <p className="text-xs text-slate-600">{dtc.driver_advice}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {obdLogs.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
                      <Cpu className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="text-sm font-bold text-slate-700">No OBD-II Scan Logs Yet</p>
                      <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                        Record diagnostic trouble codes (DTCs) from your OBD-II tool or workshop scan to maintain a complete health timeline for this vehicle.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {obdLogs.map((log) => {
                        const codes = Array.isArray(log.dtc_codes) ? log.dtc_codes : [];
                        return (
                          <div
                            key={String(log.id)}
                            className="rounded-xl border border-slate-200 p-4 space-y-2.5"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-slate-900 text-sm">
                                    {log.adapter_name || 'OBD-II Scan'}
                                  </span>
                                  {log.protocol && (
                                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                                      {log.protocol}
                                    </span>
                                  )}
                                  {log.mileage_km !== null && log.mileage_km !== undefined && (
                                    <span className="text-xs font-semibold text-slate-600">
                                      @ {formatKm(log.mileage_km)}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-400 mt-0.5">
                                  {formatDateTime(log.scanned_at)}
                                </p>
                              </div>

                              <div className="flex items-center gap-2">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${
                                    codes.length === 0
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : 'bg-rose-50 text-rose-700 border-rose-200'
                                  }`}
                                >
                                  {codes.length === 0
                                    ? 'ALL CLEAR (0 DTC)'
                                    : `${codes.length} FAULT${codes.length > 1 ? 'S' : ''}`}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteObdLog(log)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                  aria-label="Delete OBD scan log"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            {codes.length > 0 && (
                              <div className="flex flex-wrap gap-2">
                                {codes.map((entry, idx) => (
                                  <span
                                    key={`${entry.code}-${idx}`}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-xs font-mono font-bold text-rose-800"
                                  >
                                    <AlertTriangle className="w-3 h-3 text-rose-600" />
                                    {entry.code}
                                    {entry.description ? ` — ${entry.description}` : ''}
                                  </span>
                                ))}
                              </div>
                            )}

                            {log.notes && (
                              <p className="text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
                                {log.notes}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* 3-Step Sri Lankan Vehicle Picker Modal (Add & Edit) */}
      <VehiclePickerModal
        open={pickerOpen}
        editingVehicle={editingVehicle}
        saving={savingVehicle}
        onClose={() => {
          setPickerOpen(false);
          setEditingVehicle(null);
        }}
        onSubmit={handleVehicleSubmit}
      />

      {/* Update Odometer Modal */}
      {mileageModalOpen && selectedVehicle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Gauge className="w-5 h-5 text-[#C2002F]" />
                Update Odometer (km)
              </h2>
              <button
                type="button"
                onClick={() => setMileageModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveMileage} className="p-6 space-y-4">
              <p className="text-xs text-slate-500">
                Updating current mileage for <strong>{selectedVehicle.year} {selectedVehicle.make} {selectedVehicle.model}</strong> ({selectedVehicle.license_plate}) recalculates all next-replacement due alerts.
              </p>

              <label className="block">
                <span className="text-xs font-bold text-slate-700">Current Odometer (km) *</span>
                <input
                  type="number"
                  required
                  min={0}
                  step={1}
                  value={currentKmInput}
                  onChange={(e) => setCurrentKmInput(e.target.value)}
                  placeholder="e.g. 74200"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold text-slate-700">
                  Initial / Baseline Mileage (km)
                </span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={initialKmInput}
                  onChange={(e) => setInitialKmInput(e.target.value)}
                  placeholder="e.g. 68500"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                />
              </label>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setMileageModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMileage}
                  className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#C2002F] hover:bg-[#A00027] disabled:opacity-60"
                >
                  {savingMileage ? 'Saving...' : 'Save Mileage'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Log Part Replacement Modal */}
      {replacementModalOpen && selectedVehicle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Wrench className="w-5 h-5 text-[#C2002F]" />
                  Log Part Replacement
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedVehicle.license_plate} · {selectedVehicle.year} {selectedVehicle.make} {selectedVehicle.model}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReplacementModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              id="log-replacement-form"
              onSubmit={handleSaveReplacement}
              className="p-6 overflow-y-auto space-y-4"
            >
              <div>
                <span className="block text-xs font-bold text-slate-700 mb-2">
                  Replaced Part *
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {vehicleMaintenanceParts.map((part) => {
                    const active = part.key === partKey;
                    return (
                      <button
                        key={part.key}
                        type="button"
                        onClick={() => handleSelectReplacementPart(part.key)}
                        className={`text-left px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        {part.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">
                    Mileage at Replacement (km) *
                  </span>
                  <input
                    type="number"
                    required
                    min={0}
                    step={1}
                    value={replacedKmInput}
                    onChange={(e) => setReplacedKmInput(e.target.value)}
                    placeholder="e.g. 74200"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-slate-700">
                    Next Replacement Interval (km) *
                  </span>
                  <input
                    type="number"
                    required
                    min={500}
                    step={500}
                    value={intervalKmInput}
                    onChange={(e) => setIntervalKmInput(e.target.value)}
                    placeholder={String(activePartSpec.defaultIntervalKm)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Replacement Date *</span>
                  <input
                    type="date"
                    required
                    value={replacedDateInput}
                    onChange={(e) => setReplacedDateInput(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                  />
                </label>

                <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 px-3.5 py-2.5 flex flex-col justify-center">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    Auto Next-Due Target
                  </span>
                  <span className="text-sm font-extrabold text-emerald-900 mt-0.5">
                    {previewNextDueKm !== null ? formatKm(previewNextDueKm) : 'Enter mileage'}
                    {' · '}
                    {formatShortDate(previewNextDueDate)}
                  </span>
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-bold text-slate-700">
                  Brand / Part Number / Workshop Notes (Optional)
                </span>
                <input
                  type="text"
                  value={replacementNotes}
                  onChange={(e) => setReplacementNotes(e.target.value)}
                  placeholder="e.g. Toyota Genuine 0W-20 + OEM Oil Filter 04152-YZZA6"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                />
              </label>
            </form>

            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setReplacementModalOpen(false)}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-200/70"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="log-replacement-form"
                disabled={savingReplacement}
                className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#C2002F] hover:bg-[#A00027] disabled:opacity-60"
              >
                {savingReplacement ? 'Saving...' : 'Save Replacement'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Log OBD-II Scan Modal */}
      {obdModalOpen && selectedVehicle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Cpu className="w-5 h-5 text-[#C2002F]" />
                Log OBD-II Scan Report
              </h2>
              <button
                type="button"
                onClick={() => setObdModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveObdLog} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Scanner / Adapter</span>
                  <input
                    type="text"
                    value={obdAdapter}
                    onChange={(e) => setObdAdapter(e.target.value)}
                    placeholder="Konnwei BT 5.0 / Workshop"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Mileage at Scan (km)</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={obdMileageInput}
                    onChange={(e) => setObdMileageInput(e.target.value)}
                    placeholder="e.g. 74200"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-bold text-slate-700">
                  DTC Fault Codes (leave blank if All Clear)
                </span>
                <input
                  type="text"
                  value={obdDtcInput}
                  onChange={(e) => setObdDtcInput(e.target.value.toUpperCase())}
                  placeholder="e.g. P0300, P0420 (or leave empty for 0 faults)"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold text-slate-700">Diagnostic Notes</span>
                <textarea
                  rows={3}
                  value={obdNotes}
                  onChange={(e) => setObdNotes(e.target.value)}
                  placeholder="Optional observations, coolant temp, battery voltage, or mechanic feedback..."
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                />
              </label>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setObdModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingObd}
                  className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#C2002F] hover:bg-[#A00027] disabled:opacity-60"
                >
                  {savingObd ? 'Saving...' : 'Save OBD-II Log'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Vehicle Confirmation Modal */}
      {deletingVehicle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">Delete Vehicle?</h3>
                <p className="text-sm text-slate-600 mt-1">
                  Remove <strong>{deletingVehicle.year} {deletingVehicle.make} {deletingVehicle.model}</strong> ({deletingVehicle.license_plate}) and its maintenance tracker history? This cannot be undone.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingBusy}
                onClick={() => setDeletingVehicle(null)}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingBusy}
                onClick={handleConfirmDelete}
                className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-60"
              >
                {deletingBusy ? 'Deleting...' : 'Delete Vehicle'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
