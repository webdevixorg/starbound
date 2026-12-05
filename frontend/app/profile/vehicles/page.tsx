'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import api from '@/services/AxiosInstance';
import { Car, AlertCircle, Plus, X, FileText, CalendarClock } from 'lucide-react';
import { toast } from 'react-toastify';
import LoadingScreen from '@/components/UI/LoadingScreen';

interface Vehicle {
  id: number;
  make: string;
  model: string;
  year: number;
  license_plate: string;
  vin_number: string;
  last_service_date: string | null;
}

export default function VehiclesPage() {
  const { isAuthenticated, role } = useAuth();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    make: '', model: '', year: String(new Date().getFullYear()), license_plate: '', vin_number: '',
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/customer-dashboard/vehicles/', { ...form, year: Number(form.year) });
      setVehicles((prev) => [res.data, ...prev]);
      setForm({ make: '', model: '', year: String(new Date().getFullYear()), license_plate: '', vin_number: '' });
      setShowForm(false);
      toast.success('Vehicle added');
    } catch (err: any) {
      const d = err?.response?.data?.details || err?.response?.data;
      toast.error(d?.license_plate?.[0] || 'Failed to add vehicle');
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchVehicles();
    }
  }, [isAuthenticated]);

  const fetchVehicles = async () => {
    try {
      const response = await api.get('/customer-dashboard/vehicles/');
      setVehicles(response.data);
    } catch (err) {
      toast.error('Failed to load vehicles');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <LoadingScreen />;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <Car className="w-6 h-6 text-emerald-600" />
            My Vehicles
          </h1>
          <p className="text-slate-500 mt-1">Manage your vehicles and view their service history.</p>
        </div>
        <button
          type="button"
          aria-label={showForm ? 'Close add vehicle form' : 'Add vehicle'}
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3 rounded-xl font-bold transition-colors"
        >
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showForm ? 'Cancel' : 'Add Vehicle'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleAdd} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {([['make', 'Make'], ['model', 'Model'], ['year', 'Year'], ['license_plate', 'License Plate'], ['vin_number', 'VIN (optional)']] as const).map(([key, label]) => (
            <label key={key} className="text-sm font-bold text-slate-700 flex flex-col gap-1">
              {label}
              <input
                id={`vehicle-${key}`}
                value={form[key]}
                type={key === 'year' ? 'number' : 'text'}
                required={key !== 'vin_number'}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                className="border border-slate-200 rounded-xl px-4 py-2 font-normal focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </label>
          ))}
          <div className="flex items-end">
            <button disabled={saving} type="submit" className="w-full bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white py-2.5 rounded-xl font-bold transition-colors">
              {saving ? 'Saving...' : 'Save Vehicle'}
            </button>
          </div>
        </form>
      )}

      {vehicles.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center">
          <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4">
            <AlertCircle className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">No Vehicles Found</h3>
          <p className="text-slate-500 max-w-sm">
            You don't have any vehicles registered yet. Use the Add Vehicle button to register your first one.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {vehicles.map((vehicle) => (
            <div key={vehicle.id} className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden hover:shadow-md transition-shadow">
              <div className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">{vehicle.make} {vehicle.model}</h3>
                    <p className="text-slate-500 font-medium">{vehicle.year}</p>
                  </div>
                  <div className="bg-slate-100 px-3 py-1 rounded-lg border border-slate-200">
                    <span className="text-sm font-bold text-slate-700 font-mono">{vehicle.license_plate}</span>
                  </div>
                </div>
                
                <div className="space-y-3 mb-6">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">VIN</span>
                    <span className="font-medium text-slate-900 font-mono">{vehicle.vin_number}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Last Service</span>
                    <span className="font-medium text-slate-900">
                      {vehicle.last_service_date ? new Date(vehicle.last_service_date).toLocaleDateString() : 'Never'}
                    </span>
                  </div>
                </div>
                
                <div className="flex flex-col sm:flex-row gap-2 mt-4">
                  <Link 
                    href={`/profile/vehicles/${vehicle.id}/scheduled`}
                    className="flex-1 flex items-center justify-center gap-2 bg-blue-50 hover:bg-blue-100 text-blue-700 py-3 rounded-xl font-bold transition-colors text-sm"
                  >
                    <CalendarClock className="w-4 h-4" />
                    Scheduled
                  </Link>
                  <Link 
                    href={`/profile/vehicles/${vehicle.id}/history`}
                    className="flex-1 flex items-center justify-center gap-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 py-3 rounded-xl font-bold transition-colors text-sm"
                  >
                    <FileText className="w-4 h-4" />
                    History
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
