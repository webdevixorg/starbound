import axiosInstance from './AxiosInstance';

export type DeliveryRunStatus =
  | 'pending'
  | 'sourced'
  | 'assigned_to_staff'
  | 'in_transit'
  | 'delivered'
  | 'cancelled';

export interface ServiceCenterDetails {
  id: number;
  center_name: string;
  contact_name: string;
  phone: string;
  address: string;
  city: string;
}

export interface PickupDetails {
  source_type: 'supplier' | 'warehouse';
  b2b_order_id: string | null;
  b2b_status: string | null;
  delivery_method: string;
  name: string;
  contact_name: string;
  phone: string;
  address: string;
  sku: string;
  part_name: string;
}

export interface AssignedStaffDetails {
  id: number;
  full_name: string;
  staff_type: string;
  phone: string;
  vehicle_number: string;
  active_status: boolean;
}

export interface JobCardSummary {
  id: string;
  status: string;
  vehicle: {
    make: string;
    model: string;
    year: number;
    license_plate: string;
  } | null;
}

export interface DeliveryRun {
  id: string;
  service_center: number;
  service_center_name: string;
  service_center_details: ServiceCenterDetails | null;
  pickup_details: PickupDetails | null;
  assigned_staff: number | null;
  assigned_staff_details: AssignedStaffDetails | null;
  job_card: string | null;
  job_card_summary: JobCardSummary | null;
  part_name: string;
  oem_or_sku: string;
  quantity: number;
  urgency: 'standard' | 'urgent';
  vehicle_ref: string;
  status: DeliveryRunStatus;
  third_party_delivery: boolean;
  third_party_service_name: string;
  third_party_tracking_id: string;
  cancelled_by: string;
  cancellation_reason: string;
  created_at: string;
}

export interface AgentProfile {
  id: number;
  user_id: number;
  username: string;
  email: string;
  full_name: string;
  staff_type: string;
  staff_type_label: string;
  phone: string;
  vehicle_number: string;
  active_status: boolean;
  assigned_requests_count: number;
}

export interface AgentDispatchStats {
  assigned_pending_pickup: number;
  in_transit: number;
  available_to_claim: number;
  delivered_today: number;
  delivered_total: number;
  urgent_active: number;
}

export interface AgentSummaryResponse {
  profile: AgentProfile | null;
  stats: AgentDispatchStats;
  server_time: string;
}

export interface DispatchActionResponse {
  status: string;
  run?: DeliveryRun;
}

export interface GeoCoords {
  lat: number;
  lng: number;
  accuracy?: number;
  updatedAt: number;
}

export async function fetchDispatchQueue(): Promise<DeliveryRun[]> {
  const res = await axiosInstance.get<DeliveryRun[]>('/staff/dispatch/queue/');
  return Array.isArray(res.data) ? res.data : [];
}

export async function fetchAgentSummary(): Promise<AgentSummaryResponse> {
  const res = await axiosInstance.get<AgentSummaryResponse>('/staff/dispatch/agent-summary/');
  return res.data;
}

export async function claimDeliveryRun(id: string): Promise<DispatchActionResponse> {
  const res = await axiosInstance.patch<DispatchActionResponse>(`/staff/dispatch/${id}/assign/`);
  return res.data;
}

export async function releaseDeliveryRun(id: string): Promise<DispatchActionResponse> {
  const res = await axiosInstance.patch<DispatchActionResponse>(`/staff/dispatch/${id}/unassign/`);
  return res.data;
}

export async function markRunPickedUp(id: string): Promise<DispatchActionResponse> {
  const res = await axiosInstance.patch<DispatchActionResponse>(`/staff/dispatch/${id}/pickup/`);
  return res.data;
}

export async function markRunDelivered(id: string): Promise<DispatchActionResponse> {
  const res = await axiosInstance.patch<DispatchActionResponse>(`/staff/dispatch/${id}/deliver/`);
  return res.data;
}

export async function updateAgentProfile(payload: {
  active_status?: boolean;
  vehicle_number?: string;
  phone?: string;
}): Promise<AgentProfile> {
  const res = await axiosInstance.patch<AgentProfile>('/staff/dispatch/profile/', payload);
  return res.data;
}

export function getPickupAddressText(run: DeliveryRun): string {
  const p = run.pickup_details;
  if (!p) return 'Logivis Central Warehouse, Sri Lanka';
  const parts = [p.name, p.address].map((s) => (s || '').trim()).filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : 'Logivis Central Warehouse, Sri Lanka';
}

export function getDropoffAddressText(run: DeliveryRun): string {
  const sc = run.service_center_details;
  if (!sc) return run.service_center_name || 'Service Center, Sri Lanka';
  const parts = [sc.center_name, sc.address, sc.city]
    .map((s) => (s || '').trim())
    .filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : run.service_center_name || 'Service Center, Sri Lanka';
}

export function getNextStopInfo(run: DeliveryRun): {
  type: 'pickup' | 'dropoff';
  label: string;
  name: string;
  contactName: string;
  phone: string;
  address: string;
  query: string;
} {
  if (run.status === 'assigned_to_staff' || run.status === 'pending' || run.status === 'sourced') {
    const p = run.pickup_details;
    const address = (p?.address || '').trim();
    const name = (p?.name || 'Logivis Central Warehouse').trim();
    return {
      type: 'pickup',
      label: p?.source_type === 'supplier' ? 'Supplier Pickup' : 'Warehouse Pickup',
      name,
      contactName: (p?.contact_name || '').trim(),
      phone: (p?.phone || '').trim(),
      address,
      query: address ? `${name}, ${address}, Sri Lanka` : `${name}, Sri Lanka`,
    };
  }

  const sc = run.service_center_details;
  const name = (sc?.center_name || run.service_center_name || 'Service Center').trim();
  const addressParts = [sc?.address, sc?.city].map((s) => (s || '').trim()).filter(Boolean);
  const address = addressParts.join(', ');
  return {
    type: 'dropoff',
    label: 'Service Center Drop-off',
    name,
    contactName: (sc?.contact_name || '').trim(),
    phone: (sc?.phone || '').trim(),
    address,
    query: address ? `${name}, ${address}, Sri Lanka` : `${name}, Sri Lanka`,
  };
}

export function buildGoogleMapsDirectionsUrl(
  destinationQuery: string,
  originCoords?: GeoCoords | null,
  originAddress?: string
): string {
  const params = new URLSearchParams({
    api: '1',
    destination: destinationQuery,
    travelmode: 'driving',
  });
  if (originCoords) {
    params.set('origin', `${originCoords.lat.toFixed(6)},${originCoords.lng.toFixed(6)}`);
  } else if (originAddress && originAddress.trim()) {
    params.set('origin', originAddress.trim());
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function buildGoogleMapsEmbedUrl(query: string): string {
  const params = new URLSearchParams({
    q: query,
    z: '14',
    output: 'embed',
  });
  return `https://maps.google.com/maps?${params.toString()}`;
}
