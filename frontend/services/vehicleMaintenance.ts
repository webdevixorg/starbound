import api from '@/services/AxiosInstance';

export interface CustomerVehicle {
  id: number;
  make: string;
  model: string;
  year: number;
  license_plate: string;
  vin_number: string;
  last_service_date: string | null;
  initial_mileage_km?: number | null;
  current_mileage_km?: number | null;
  mileage_updated_at?: string | null;
  is_selected?: boolean;
}

export interface JobServiceItem {
  id: number;
  service_name?: string;
  mechanic_notes?: string;
  price_charged: string | number;
}

export interface JobCardRecord {
  id: string;
  service_center_name?: string;
  status: string;
  total_labor_cost: string | number;
  total_parts_cost: string | number;
  created_at: string;
  scheduled_for?: string | null;
  completed_at?: string | null;
  services?: JobServiceItem[];
}

export type MaintenancePartKey =
  | 'engine_oil'
  | 'oil_filter'
  | 'engine_air_filter'
  | 'cabin_air_filter'
  | 'cvt_fluid'
  | 'spark_plugs'
  | 'brake_pads'
  | 'brake_fluid'
  | 'coolant'
  | 'wiper_blades';

export interface MaintenancePartSpec {
  key: MaintenancePartKey;
  label: string;
  shortLabel: string;
  defaultIntervalKm: number;
  defaultIntervalMonths: number;
  shopQuery: string;
  categorySlug: string;
}

export const MAINTENANCE_PARTS: MaintenancePartSpec[] = [
  {
    key: 'engine_oil',
    label: 'Engine Oil',
    shortLabel: 'Engine Oil',
    defaultIntervalKm: 5000,
    defaultIntervalMonths: 6,
    shopQuery: 'engine oil',
    categorySlug: 'oils-cvt-coolants',
  },
  {
    key: 'oil_filter',
    label: 'Oil Filter',
    shortLabel: 'Oil Filter',
    defaultIntervalKm: 5000,
    defaultIntervalMonths: 6,
    shopQuery: 'oil filter',
    categorySlug: 'filters',
  },
  {
    key: 'cabin_air_filter',
    label: 'Cabin Air Filter',
    shortLabel: 'Cabin Filter',
    defaultIntervalKm: 10000,
    defaultIntervalMonths: 6,
    shopQuery: 'cabin filter',
    categorySlug: 'filters',
  },
  {
    key: 'engine_air_filter',
    label: 'Engine Air Filter',
    shortLabel: 'Air Filter',
    defaultIntervalKm: 15000,
    defaultIntervalMonths: 12,
    shopQuery: 'air filter',
    categorySlug: 'filters',
  },
  {
    key: 'cvt_fluid',
    label: 'CVT / Transmission Fluid',
    shortLabel: 'CVT / ATF',
    defaultIntervalKm: 40000,
    defaultIntervalMonths: 24,
    shopQuery: 'cvt',
    categorySlug: 'oils-cvt-coolants',
  },
  {
    key: 'spark_plugs',
    label: 'Iridium Spark Plugs',
    shortLabel: 'Spark Plugs',
    defaultIntervalKm: 60000,
    defaultIntervalMonths: 36,
    shopQuery: 'spark plug',
    categorySlug: 'ignition-electrical',
  },
  {
    key: 'brake_pads',
    label: 'Brake Pads',
    shortLabel: 'Brake Pads',
    defaultIntervalKm: 35000,
    defaultIntervalMonths: 24,
    shopQuery: 'brake pad',
    categorySlug: 'brake-pads-maintenance',
  },
  {
    key: 'brake_fluid',
    label: 'DOT 4 Brake Fluid',
    shortLabel: 'Brake Fluid',
    defaultIntervalKm: 40000,
    defaultIntervalMonths: 24,
    shopQuery: 'brake fluid',
    categorySlug: 'brake-pads-maintenance',
  },
  {
    key: 'coolant',
    label: 'Engine / Inverter Coolant',
    shortLabel: 'Coolant',
    defaultIntervalKm: 80000,
    defaultIntervalMonths: 48,
    shopQuery: 'coolant',
    categorySlug: 'oils-cvt-coolants',
  },
  {
    key: 'wiper_blades',
    label: 'Wiper Blades',
    shortLabel: 'Wipers',
    defaultIntervalKm: 15000,
    defaultIntervalMonths: 12,
    shopQuery: 'wiper',
    categorySlug: 'wipers-visibility',
  },
];

const PURE_EV_TOKENS = [
  'leaf',
  'aze0',
  'ze0',
  'ze1',
  'atto 3',
  'dolphin',
  'byd seal',
  'yuan plus',
  'mg4',
  'zs ev',
  'ioniq 5',
  'ioniq 6',
  'kona ev',
  'ev6',
  'ev9',
  'bz4x',
  'model 3',
  'model y',
  'omoda e5',
  'ariya',
  'id.3',
  'id.4',
  'ora good cat',
  'binguo',
  'air ev',
  'electric',
  'bev',
];

const ICE_ONLY_PART_KEYS: MaintenancePartKey[] = [
  'engine_oil',
  'oil_filter',
  'engine_air_filter',
  'cvt_fluid',
  'spark_plugs',
];

export function isPureEvVehicle(
  vehicle?: { make?: string | null; model?: string | null; vin_number?: string | null } | null
): boolean {
  if (!vehicle) return false;
  const combined = `${vehicle.make || ''} ${vehicle.model || ''} ${vehicle.vin_number || ''}`.toLowerCase();
  if (/\b(hybrid|phev|plug-in|e-power|e:hev)\b/.test(combined)) return false;
  return PURE_EV_TOKENS.some((tok) => combined.includes(tok)) || /\bev\b/.test(combined);
}

export function getMaintenancePartsForVehicle(
  vehicle?: { make?: string | null; model?: string | null; vin_number?: string | null } | null
): MaintenancePartSpec[] {
  if (isPureEvVehicle(vehicle)) {
    return MAINTENANCE_PARTS.filter((p) => !ICE_ONLY_PART_KEYS.includes(p.key)).map((p) =>
      p.key === 'coolant' ? { ...p, label: 'EV Inverter / Battery Coolant', shortLabel: 'EV Coolant' } : p
    );
  }
  return MAINTENANCE_PARTS;
}

export interface PartReplacementRecord {
  id: number | string;
  vehicle: number;
  part_key: MaintenancePartKey;
  part_label: string;
  replaced_at_km: number;
  interval_km: number;
  next_due_km: number;
  replaced_date: string; // YYYY-MM-DD
  next_due_date: string | null; // YYYY-MM-DD
  notes?: string;
  created_at?: string;
}

export interface ObdDtcEntry {
  code: string;
  description?: string;
  severity?: 'critical' | 'warning' | 'info';
}

export interface VehicleObdScanLog {
  id: number | string;
  vehicle: number;
  adapter_name?: string;
  protocol?: string;
  mileage_km?: number | null;
  dtc_codes: ObdDtcEntry[];
  live_data?: Record<string, string | number | null>;
  notes?: string;
  scanned_at: string;
}

export type ReplacementStatus = 'ok' | 'due_soon' | 'overdue';

export interface ComputedPartTracker {
  spec: MaintenancePartSpec;
  latest: PartReplacementRecord;
  kmRemaining: number | null;
  progressPct: number;
  status: ReplacementStatus;
}

const LOCAL_MILEAGE_KEY = 'logivis_web_vehicle_mileage_v1';
const LOCAL_REPLACEMENTS_KEY = 'logivis_web_vehicle_replacements_v1';
const LOCAL_OBD_KEY = 'logivis_web_vehicle_obd_logs_v1';

export function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addMonthsIso(isoDate: string, months: number): string {
  const parts = isoDate.split('-').map(Number);
  const base =
    parts.length === 3 && parts.every((n) => Number.isFinite(n))
      ? new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]))
      : new Date();
  base.setUTCMonth(base.getUTCMonth() + months);
  return base.toISOString().slice(0, 10);
}

export function formatKm(km: number | null | undefined): string {
  if (km === null || km === undefined || !Number.isFinite(km)) return 'Not set';
  return `${Math.round(km).toLocaleString('en-US')} km`;
}

export function computeReplacementStatus(
  record: PartReplacementRecord,
  currentKm: number | null,
  todayIso: string = getTodayIso()
): { kmRemaining: number | null; progressPct: number; status: ReplacementStatus } {
  const kmRemaining =
    currentKm !== null && Number.isFinite(currentKm) ? record.next_due_km - currentKm : null;

  const progressPct =
    kmRemaining !== null && record.interval_km > 0
      ? Math.max(0, Math.min(100, Math.round(((record.interval_km - kmRemaining) / record.interval_km) * 100)))
      : 0;

  const isDateOverdue = Boolean(record.next_due_date && todayIso > record.next_due_date);

  let isDateSoon = false;
  if (record.next_due_date && !isDateOverdue) {
    const dueMs = Date.parse(`${record.next_due_date}T00:00:00Z`);
    const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
    if (Number.isFinite(dueMs) && Number.isFinite(todayMs)) {
      const daysLeft = (dueMs - todayMs) / (1000 * 60 * 60 * 24);
      if (daysLeft <= 30) isDateSoon = true;
    }
  }

  if ((kmRemaining !== null && kmRemaining <= 0) || isDateOverdue) {
    return { kmRemaining, progressPct: 100, status: 'overdue' };
  }
  const soonThreshold = Math.max(500, Math.round(record.interval_km * 0.15));
  if ((kmRemaining !== null && kmRemaining <= soonThreshold) || isDateSoon) {
    return { kmRemaining, progressPct, status: 'due_soon' };
  }
  return { kmRemaining, progressPct, status: 'ok' };
}

export function buildVehicleTrackers(
  records: PartReplacementRecord[],
  currentKm: number | null,
  todayIso: string = getTodayIso()
): ComputedPartTracker[] {
  const latestByPart = new Map<MaintenancePartKey, PartReplacementRecord>();
  for (const rec of records) {
    const prev = latestByPart.get(rec.part_key);
    if (
      !prev ||
      rec.replaced_at_km > prev.replaced_at_km ||
      (rec.replaced_at_km === prev.replaced_at_km && rec.replaced_date > prev.replaced_date)
    ) {
      latestByPart.set(rec.part_key, rec);
    }
  }

  const trackers: ComputedPartTracker[] = [];
  for (const spec of MAINTENANCE_PARTS) {
    const latest = latestByPart.get(spec.key);
    if (!latest) continue;
    const { kmRemaining, progressPct, status } = computeReplacementStatus(latest, currentKm, todayIso);
    trackers.push({ spec, latest, kmRemaining, progressPct, status });
  }

  const rank: Record<ReplacementStatus, number> = { overdue: 0, due_soon: 1, ok: 2 };
  trackers.sort((a, b) => rank[a.status] - rank[b.status]);
  return trackers;
}

// Local cache helpers (seamless fallback if backend endpoints haven't finished deploying yet)
function readLocalMap<T>(key: string): Record<string, T> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalMap<T>(key: string, map: Record<string, T>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function getLocalMileageFallback(vehicleId: number): {
  initialKm: number | null;
  currentKm: number | null;
} {
  const map = readLocalMap<{ initialKm: number | null; currentKm: number | null }>(LOCAL_MILEAGE_KEY);
  return map[String(vehicleId)] || { initialKm: null, currentKm: null };
}

export function setLocalMileageFallback(
  vehicleId: number,
  initialKm: number | null,
  currentKm: number | null
): void {
  const map = readLocalMap<{ initialKm: number | null; currentKm: number | null }>(LOCAL_MILEAGE_KEY);
  map[String(vehicleId)] = { initialKm, currentKm };
  writeLocalMap(LOCAL_MILEAGE_KEY, map);
}

export async function fetchVehicleReplacements(vehicleId: number): Promise<PartReplacementRecord[]> {
  try {
    const res = await api.get<PartReplacementRecord[]>(
      `/customer-dashboard/vehicles/${vehicleId}/replacements/`
    );
    const list = Array.isArray(res.data) ? res.data : [];
    const localMap = readLocalMap<PartReplacementRecord[]>(LOCAL_REPLACEMENTS_KEY);
    localMap[String(vehicleId)] = list;
    writeLocalMap(LOCAL_REPLACEMENTS_KEY, localMap);
    return list;
  } catch (err: any) {
    if (err?.response?.status === 404) {
      const localMap = readLocalMap<PartReplacementRecord[]>(LOCAL_REPLACEMENTS_KEY);
      return localMap[String(vehicleId)] || [];
    }
    throw err;
  }
}

export async function createVehicleReplacement(
  vehicleId: number,
  payload: {
    part_key: MaintenancePartKey;
    part_label: string;
    replaced_at_km: number;
    interval_km: number;
    next_due_km: number;
    replaced_date: string;
    next_due_date: string | null;
    notes?: string;
  }
): Promise<PartReplacementRecord> {
  try {
    const res = await api.post<PartReplacementRecord>(
      `/customer-dashboard/vehicles/${vehicleId}/replacements/`,
      payload
    );
    return res.data;
  } catch (err: any) {
    if (err?.response?.status === 404) {
      const record: PartReplacementRecord = {
        id: `local-${Date.now()}`,
        vehicle: vehicleId,
        ...payload,
        created_at: new Date().toISOString(),
      };
      const localMap = readLocalMap<PartReplacementRecord[]>(LOCAL_REPLACEMENTS_KEY);
      const prev = localMap[String(vehicleId)] || [];
      localMap[String(vehicleId)] = [record, ...prev];
      writeLocalMap(LOCAL_REPLACEMENTS_KEY, localMap);
      return record;
    }
    throw err;
  }
}

export async function deleteVehicleReplacement(
  vehicleId: number,
  replacementId: number | string
): Promise<void> {
  if (typeof replacementId === 'string' && replacementId.startsWith('local-')) {
    const localMap = readLocalMap<PartReplacementRecord[]>(LOCAL_REPLACEMENTS_KEY);
    localMap[String(vehicleId)] = (localMap[String(vehicleId)] || []).filter(
      (r) => String(r.id) !== String(replacementId)
    );
    writeLocalMap(LOCAL_REPLACEMENTS_KEY, localMap);
    return;
  }
  await api.delete(`/customer-dashboard/vehicles/${vehicleId}/replacements/${replacementId}/`);
}

export async function fetchVehicleObdLogs(vehicleId: number): Promise<VehicleObdScanLog[]> {
  try {
    const res = await api.get<VehicleObdScanLog[]>(
      `/customer-dashboard/vehicles/${vehicleId}/obd-logs/`
    );
    const list = Array.isArray(res.data) ? res.data : [];
    const localMap = readLocalMap<VehicleObdScanLog[]>(LOCAL_OBD_KEY);
    localMap[String(vehicleId)] = list;
    writeLocalMap(LOCAL_OBD_KEY, localMap);
    return list;
  } catch (err: any) {
    if (err?.response?.status === 404) {
      const localMap = readLocalMap<VehicleObdScanLog[]>(LOCAL_OBD_KEY);
      return localMap[String(vehicleId)] || [];
    }
    throw err;
  }
}

export async function createVehicleObdLog(
  vehicleId: number,
  payload: {
    adapter_name?: string;
    protocol?: string;
    mileage_km?: number | null;
    dtc_codes: ObdDtcEntry[];
    live_data?: Record<string, string | number | null>;
    notes?: string;
  }
): Promise<VehicleObdScanLog> {
  try {
    const res = await api.post<VehicleObdScanLog>(
      `/customer-dashboard/vehicles/${vehicleId}/obd-logs/`,
      payload
    );
    return res.data;
  } catch (err: any) {
    if (err?.response?.status === 404) {
      const record: VehicleObdScanLog = {
        id: `local-${Date.now()}`,
        vehicle: vehicleId,
        ...payload,
        scanned_at: new Date().toISOString(),
      };
      const localMap = readLocalMap<VehicleObdScanLog[]>(LOCAL_OBD_KEY);
      const prev = localMap[String(vehicleId)] || [];
      localMap[String(vehicleId)] = [record, ...prev];
      writeLocalMap(LOCAL_OBD_KEY, localMap);
      return record;
    }
    throw err;
  }
}

export async function deleteVehicleObdLog(
  vehicleId: number,
  logId: number | string
): Promise<void> {
  if (typeof logId === 'string' && logId.startsWith('local-')) {
    const localMap = readLocalMap<VehicleObdScanLog[]>(LOCAL_OBD_KEY);
    localMap[String(vehicleId)] = (localMap[String(vehicleId)] || []).filter(
      (r) => String(r.id) !== String(logId)
    );
    writeLocalMap(LOCAL_OBD_KEY, localMap);
    return;
  }
  await api.delete(`/customer-dashboard/vehicles/${vehicleId}/obd-logs/${logId}/`);
}

export interface ObdDtcRecord {
  id: number | null;
  code: string;
  manufacturer: string;
  category: 'P' | 'C' | 'B' | 'U';
  is_generic: boolean;
  title: string;
  system: string;
  severity: 'critical' | 'warning' | 'info';
  description: string;
  driver_advice: string;
  part_search_queries: string[];
  category_slug: string;
  found?: boolean;
}

export async function searchObdDtcs(params: {
  search?: string;
  category?: string;
  make?: string;
  page?: number;
  page_size?: number;
}): Promise<{ count: number; results: ObdDtcRecord[] }> {
  const res = await api.get<{ count: number; results: ObdDtcRecord[] }>('/obd-dtcs/', {
    params,
  });
  return {
    count: res.data?.count || 0,
    results: Array.isArray(res.data?.results) ? res.data.results : [],
  };
}

export async function batchLookupObdDtcs(
  codes: string[],
  make?: string
): Promise<Record<string, ObdDtcRecord>> {
  if (codes.length === 0) return {};
  try {
    const res = await api.post<{ count: number; results: Record<string, ObdDtcRecord> }>(
      '/obd-dtcs/batch/',
      { codes, make: make || '' }
    );
    return res.data?.results || {};
  } catch {
    return {};
  }
}

export interface ServiceKitItem {
  slot: string;
  id: number;
  slug: string;
  title: string;
  sku: string;
  price_lkr: number;
  image: string;
  stock_quantity: number;
}

export interface VehicleServiceKit {
  vehicle_id: number;
  vehicle_label: string;
  kit_name: string;
  promo_code: string;
  discount_percent: number;
  regular_total_lkr: number;
  savings_lkr: number;
  bundle_total_lkr: number;
  free_shipping_unlocked: boolean;
  items: ServiceKitItem[];
}

export interface VehicleAiDiagnosis {
  urgency: 'safe_to_drive' | 'service_soon' | 'inspect_immediately' | 'do_not_drive';
  headline: string;
  summary: string;
  likely_causes: string[];
  recommended_checks: string[];
  sri_lanka_tips: string[];
  vehicle_label: string;
  model_used: string;
  resolved_dtcs: Array<{
    code: string;
    manufacturer: string;
    title: string;
    system: string;
    severity: string;
  }>;
}

export async function fetchVehicleServiceKit(vehicleId: number): Promise<VehicleServiceKit | null> {
  try {
    const res = await api.get<VehicleServiceKit>(
      `/customer-dashboard/vehicles/${vehicleId}/service-kit/`
    );
    return res.data;
  } catch {
    return null;
  }
}

export async function runVehicleAiDiagnosis(
  vehicleId: number,
  payload?: { dtc_codes?: string[]; notes?: string }
): Promise<VehicleAiDiagnosis> {
  const res = await api.post<VehicleAiDiagnosis>(
    `/customer-dashboard/vehicles/${vehicleId}/ai-diagnose/`,
    payload || {}
  );
  return res.data;
}

export async function selectCustomerVehicle(vehicleId: number): Promise<void> {
  await api.post(`/customer-dashboard/vehicles/${vehicleId}/select/`);
}



