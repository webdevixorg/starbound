'use client';

import React from 'react';
import {
  Car,
  Wrench,
  CalendarDays,
  ArrowLeft,
  AlertCircle,
  Clock,
  CalendarClock,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import api from '@/services/AxiosInstance';
import { toast } from 'react-toastify';
import LoadingScreen from '@/components/UI/LoadingScreen';
import { useSiteSettings } from '@/context/SiteSettingsContext';

const ACTIVE = ['inspection', 'estimating', 'in_progress'];

const daysUntil = (iso: string) => {
  const d = Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
  return d <= 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`;
};
const total = (j: any) => (parseFloat(j.total_labor_cost) + parseFloat(j.total_parts_cost)).toFixed(2);
const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export default function VehicleScheduledPage() {
  const params = useParams();
  const vehicleId = params.id as string;
  const [vehicle, setVehicle] = React.useState<any>(null);
  const [jobs, setJobs] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [rescheduleId, setRescheduleId] = React.useState<string | null>(null);
  const [newDate, setNewDate] = React.useState('');
  const { convertPrice } = useSiteSettings();

  const fetchScheduled = React.useCallback(async () => {
    try {
      const response = await api.get(`/customer-dashboard/${vehicleId}/history/`);
      setVehicle(response.data.vehicle);
      setJobs(response.data.jobs);
    } catch (err) {
      toast.error('Failed to load scheduled services');
    } finally {
      setLoading(false);
    }
  }, [vehicleId]);

  React.useEffect(() => {
    fetchScheduled();
  }, [fetchScheduled]);

  const act = async (id: string, action: 'cancel' | 'reschedule', body?: object) => {
    try {
      await api.post(`/customer-dashboard/${id}/${action}/`, body || {});
      toast.success(action === 'cancel' ? 'Service cancelled' : 'Service rescheduled');
      setRescheduleId(null);
      fetchScheduled();
    } catch (err: any) {
      const d = err?.response?.data?.details || err?.response?.data;
      toast.error(d?.scheduled_for?.[0] || d?.detail || d?.[0] || 'Action failed');
    }
  };

  const upcoming = jobs
    .filter((j) => j.status === 'scheduled')
    .sort((a, b) => +new Date(a.scheduled_for) - +new Date(b.scheduled_for));
  const inService = jobs.filter((j) => ACTIVE.includes(j.status));

  if (loading) return <LoadingScreen />;
  if (!vehicle) return <div className="p-8 text-center text-slate-500">Vehicle not found</div>;

  const serviceChips = (job: any) =>
    job.services?.length > 0 ? (
      <ul className="flex flex-wrap gap-2">
        {job.services.map((svc: any) => (
          <li key={svc.id} className="text-xs font-semibold text-slate-600 bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
            {svc.service_name}
          </li>
        ))}
      </ul>
    ) : (
      <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
        <AlertCircle className="w-3.5 h-3.5 text-slate-400" /> No services recorded
      </div>
    );

  return (
    <div className="space-y-6 pb-20">
      <Link
        href="/profile/vehicles"
        className="inline-flex items-center gap-2 text-slate-500 hover:text-slate-900 font-bold transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to My Vehicles
      </Link>

      <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-blue-900 rounded-3xl p-6 lg:p-10 text-white shadow-xl relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border border-blue-800">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500 rounded-full blur-3xl opacity-20 -mr-20 -mt-20 pointer-events-none"></div>

        <div className="flex items-center gap-5 relative z-10">
          <div className="w-16 h-16 rounded-2xl bg-blue-500 flex items-center justify-center text-white shadow-lg shadow-blue-500/25 shrink-0">
            <Car className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-3xl font-black tracking-tight">{vehicle.year} {vehicle.make} {vehicle.model}</h1>
            <div className="flex items-center gap-3 mt-2 text-sm text-blue-200 font-medium">
              <span className="bg-blue-800 text-blue-100 px-2 py-0.5 rounded border border-blue-700 font-mono">
                {vehicle.license_plate}
              </span>
              <span className="hidden sm:inline">•</span>
              <span className="font-mono">VIN: {vehicle.vin_number || 'N/A'}</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 w-full md:w-auto">
          <Link href="/book-service" className="w-full md:w-auto px-6 py-3 rounded-xl bg-blue-500 hover:bg-blue-600 text-white font-bold text-sm shadow-lg shadow-blue-500/25 active:scale-95 transition-all flex justify-center items-center gap-2">
            <Wrench className="w-4 h-4" />
            Book Service
          </Link>
        </div>
      </div>

      {inService.length > 0 && (
        <section aria-label="In service now" className="rounded-3xl border border-orange-200 bg-orange-50 p-5 space-y-3">
          <h2 className="text-sm font-black uppercase tracking-wider text-orange-700 flex items-center gap-2">
            <Wrench className="w-4 h-4" /> In Service Now
          </h2>
          {inService.map((job) => (
            <div key={job.id} className="bg-white rounded-2xl p-4 border border-orange-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-bold text-slate-900">{job.service_center_name}</p>
                <p className="text-xs font-bold uppercase text-orange-600">{String(job.status).replace('_', ' ')}</p>
              </div>
              {serviceChips(job)}
            </div>
          ))}
        </section>
      )}

      <section aria-label="Upcoming services" className="bg-white rounded-3xl shadow-xs border border-slate-200/80 p-6 lg:p-8">
        <h2 className="text-xl font-black text-slate-900 mb-6 flex items-center gap-2">
          <CalendarClock className="w-6 h-6 text-blue-500" />
          Upcoming Services
        </h2>

        {upcoming.length === 0 ? (
          <div className="flex flex-col items-center text-center py-8 gap-3">
            <div className="w-14 h-14 rounded-full bg-blue-50 flex items-center justify-center">
              <CalendarDays className="w-7 h-7 text-blue-400" />
            </div>
            <p className="font-bold text-slate-900">No upcoming services</p>
            <p className="text-sm text-slate-500">Keep your vehicle in top shape by booking its next service.</p>
            <Link href="/book-service" className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-colors">
              Book Service
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {upcoming.map((job) => (
              <article key={job.id} className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-5 flex gap-4">
                <div className="w-16 shrink-0 rounded-xl bg-blue-600 text-white flex flex-col items-center justify-center py-2 shadow-md shadow-blue-600/20">
                  <span className="text-[10px] font-bold uppercase">
                    {new Date(job.scheduled_for).toLocaleDateString(undefined, { month: 'short' })}
                  </span>
                  <span className="text-2xl font-black leading-none">{new Date(job.scheduled_for).getDate()}</span>
                </div>
                <div className="flex-1 min-w-0 space-y-3">
                  <div>
                    <p className="font-bold text-slate-900 truncate">{job.service_center_name}</p>
                    <p className="text-xs font-bold text-blue-600 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(job.scheduled_for).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {daysUntil(job.scheduled_for)}
                    </p>
                  </div>
                  {serviceChips(job)}
                  <p className="text-sm text-slate-500">
                    Est. cost <span className="font-black text-slate-900">{convertPrice(parseFloat(total(job))).formatted}</span>
                    <span className="text-xs"> · paid at the service center</span>
                  </p>

                  {rescheduleId === job.id ? (
                    <div className="flex flex-wrap gap-2 items-center">
                      <input
                        id={`reschedule-${job.id}`}
                        aria-label="New date and time"
                        type="datetime-local"
                        value={newDate}
                        min={toLocalInput(new Date().toISOString())}
                        onChange={(e) => setNewDate(e.target.value)}
                        className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => act(job.id, 'reschedule', { scheduled_for: newDate })}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                      >
                        Confirm
                      </button>
                      <button type="button" onClick={() => setRescheduleId(null)} className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-bold">
                        Close
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => { setRescheduleId(job.id); setNewDate(toLocalInput(job.scheduled_for)); }}
                        className="px-3 py-1.5 rounded-lg bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 text-xs font-bold transition-colors"
                      >
                        Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => { if (confirm('Cancel this scheduled service?')) act(job.id, 'cancel'); }}
                        className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
