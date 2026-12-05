'use client';

import React from 'react';
import {
  Car,
  Wrench,
  CalendarDays,
  CheckCircle2,
  Settings,
  ArrowLeft,
  FileText,
  AlertCircle,
  Clock,
  CalendarClock,
  XCircle,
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

export default function VehicleServiceHistoryPage() {
  const params = useParams();
  const vehicleId = params.id as string;
  const [vehicle, setVehicle] = React.useState<any>(null);
  const [jobs, setJobs] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [rescheduleId, setRescheduleId] = React.useState<string | null>(null);
  const [newDate, setNewDate] = React.useState('');
  const { convertPrice } = useSiteSettings();

  const fetchHistory = React.useCallback(async () => {
    try {
      const response = await api.get(`/customer-dashboard/${vehicleId}/history/`);
      setVehicle(response.data.vehicle);
      setJobs(response.data.jobs);
    } catch (err) {
      toast.error('Failed to load vehicle history');
    } finally {
      setLoading(false);
    }
  }, [vehicleId]);

  React.useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const act = async (id: string, action: 'cancel' | 'reschedule', body?: object) => {
    try {
      await api.post(`/customer-dashboard/${id}/${action}/`, body || {});
      toast.success(action === 'cancel' ? 'Service cancelled' : 'Service rescheduled');
      setRescheduleId(null);
      fetchHistory();
    } catch (err: any) {
      const d = err?.response?.data?.details || err?.response?.data;
      toast.error(d?.scheduled_for?.[0] || d?.detail || d?.[0] || 'Action failed');
    }
  };

  const upcoming = jobs
    .filter((j) => j.status === 'scheduled')
    .sort((a, b) => +new Date(a.scheduled_for) - +new Date(b.scheduled_for));
  const inService = jobs.filter((j) => ACTIVE.includes(j.status));
  const history = jobs
    .filter((j) => j.status === 'completed' || j.status === 'cancelled')
    .sort((a, b) => +new Date(b.completed_at || b.created_at) - +new Date(a.completed_at || a.created_at));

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

      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-3xl p-6 lg:p-10 text-white shadow-xl relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border border-slate-800">
        <div className="absolute top-0 right-0 w-64 h-64 bg-orange-500 rounded-full blur-3xl opacity-20 -mr-20 -mt-20 pointer-events-none"></div>

        <div className="flex items-center gap-5 relative z-10">
          <div className="w-16 h-16 rounded-2xl bg-orange-500 flex items-center justify-center text-white shadow-lg shadow-orange-500/25 shrink-0">
            <Car className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-3xl font-black tracking-tight">{vehicle.year} {vehicle.make} {vehicle.model}</h1>
            <div className="flex items-center gap-3 mt-2 text-sm text-slate-400 font-medium">
              <span className="bg-slate-800 text-slate-200 px-2 py-0.5 rounded border border-slate-700 font-mono">
                {vehicle.license_plate}
              </span>
              <span className="hidden sm:inline">•</span>
              <span className="font-mono">VIN: {vehicle.vin_number || 'N/A'}</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 w-full md:w-auto">
          <Link href="/book-service" className="w-full md:w-auto px-6 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm shadow-lg shadow-orange-500/25 active:scale-95 transition-all flex justify-center items-center gap-2">
            <Wrench className="w-4 h-4" />
            Book Service
          </Link>
        </div>
      </div>



      <section aria-label="Service history" className="bg-white rounded-3xl shadow-xs border border-slate-200/80 p-6 lg:p-8">
        <h2 className="text-xl font-black text-slate-900 mb-8 flex items-center gap-2">
          <Settings className="w-6 h-6 text-orange-500" />
          Service History
        </h2>

        {history.length === 0 ? (
          <p className="text-center text-sm text-slate-500 py-6">No completed services yet.</p>
        ) : (
          <div className="space-y-8 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-200 before:to-transparent">
            {history.map((job) => {
              const cancelled = job.status === 'cancelled';
              return (
                <div key={job.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                  <div className={`flex items-center justify-center w-10 h-10 rounded-full border-4 border-white text-white shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10 ${cancelled ? 'bg-slate-400' : 'bg-emerald-500'}`}>
                    {cancelled ? <XCircle className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
                  </div>

                  <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-center mb-3 gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-500 bg-slate-50 px-2 py-1 rounded-md border border-slate-100">
                        <CalendarDays className="w-3.5 h-3.5" />
                        {new Date(job.completed_at || job.scheduled_for || job.created_at).toLocaleDateString()}
                      </div>
                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${cancelled ? 'bg-slate-100 text-slate-500' : 'bg-emerald-50 text-emerald-700'}`}>
                        {job.status}
                      </span>
                    </div>

                    <h3 className="font-bold text-slate-900 text-lg leading-snug">Service Visit</h3>
                    <p className="text-sm font-medium text-orange-600 mb-4">{job.service_center_name}</p>
                    {serviceChips(job)}

                    {!cancelled && (
                      <div className="mt-5 pt-4 border-t border-slate-100 flex justify-between items-center">
                        <div>
                          <span className="text-xs font-bold text-slate-500 uppercase block">Total Cost</span>
                          <span className="text-lg font-black text-slate-900">{convertPrice(parseFloat(total(job))).formatted}</span>
                        </div>
                        <Link
                          href={`/profile/vehicles/${vehicleId}/history/${job.id}/invoice`}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
                        >
                          <FileText className="w-3.5 h-3.5" /> View Invoice
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
