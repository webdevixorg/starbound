'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Car, Check, ChevronRight, Gauge, Search, X } from 'lucide-react';
import {
  SRI_LANKA_VEHICLE_CATALOG,
  type VehicleBrandOption,
  type VehicleModelOption,
} from '@/config/sriLankaVehicles';
import type { CustomerVehicle } from '@/services/vehicleMaintenance';

export interface VehicleFormPayload {
  make: string;
  model: string;
  year: number;
  license_plate: string;
  vin_number: string;
  initial_mileage_km: number | null;
  current_mileage_km: number | null;
}

interface VehiclePickerModalProps {
  open: boolean;
  editingVehicle: CustomerVehicle | null;
  saving?: boolean;
  onClose: () => void;
  onSubmit: (payload: VehicleFormPayload) => Promise<void> | void;
}

type Step = 'brand' | 'model' | 'details';

export default function VehiclePickerModal({
  open,
  editingVehicle,
  saving = false,
  onClose,
  onSubmit,
}: VehiclePickerModalProps) {
  const [step, setStep] = useState<Step>('brand');
  const [search, setSearch] = useState('');
  const [selectedBrand, setSelectedBrand] = useState<VehicleBrandOption | null>(null);
  const [selectedModelOption, setSelectedModelOption] = useState<VehicleModelOption | null>(null);

  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [chassis, setChassis] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [plate, setPlate] = useState('');
  const [vin, setVin] = useState('');
  const [initialMileage, setInitialMileage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setSearch('');
    if (editingVehicle) {
      setStep('details');
      setMake(editingVehicle.make || '');
      setModel(editingVehicle.model || '');
      setChassis('');
      setYear(String(editingVehicle.year || new Date().getFullYear()));
      setPlate(editingVehicle.license_plate || '');
      setVin(editingVehicle.vin_number || '');
      const kmVal = editingVehicle.current_mileage_km ?? editingVehicle.initial_mileage_km;
      setInitialMileage(kmVal !== null && kmVal !== undefined ? String(kmVal) : '');
      const foundBrand =
        SRI_LANKA_VEHICLE_CATALOG.find(
          (b) => b.brand.toLowerCase() === (editingVehicle.make || '').toLowerCase()
        ) || null;
      setSelectedBrand(foundBrand);
      setSelectedModelOption(
        foundBrand?.models.find(
          (m) => m.model.toLowerCase() === (editingVehicle.model || '').toLowerCase()
        ) || null
      );
    } else {
      setStep('brand');
      setSelectedBrand(null);
      setSelectedModelOption(null);
      setMake('');
      setModel('');
      setChassis('');
      setYear(String(new Date().getFullYear()));
      setPlate('');
      setVin('');
      setInitialMileage('');
    }
  }, [open, editingVehicle]);

  const filteredBrands = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return SRI_LANKA_VEHICLE_CATALOG;
    return SRI_LANKA_VEHICLE_CATALOG.filter(
      (b) =>
        b.brand.toLowerCase().includes(q) ||
        b.models.some((m) => m.model.toLowerCase().includes(q))
    );
  }, [search]);

  const filteredModels = useMemo(() => {
    if (!selectedBrand) return [];
    const q = search.trim().toLowerCase();
    if (!q) return selectedBrand.models;
    return selectedBrand.models.filter(
      (m) =>
        m.model.toLowerCase().includes(q) ||
        (m.popularVariants || []).some((v) => v.toLowerCase().includes(q))
    );
  }, [selectedBrand, search]);

  if (!open) return null;

  const handleSelectBrand = (brand: VehicleBrandOption) => {
    setSelectedBrand(brand);
    setMake(brand.brand);
    setSearch('');
    setStep('model');
  };

  const handleSelectModel = (modelOpt: VehicleModelOption) => {
    setSelectedModelOption(modelOpt);
    setModel(modelOpt.model);
    setChassis('');
    setSearch('');
    setStep('details');
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanMake = make.trim();
    const cleanModel = model.trim();
    const cleanPlate = plate.trim().toUpperCase();
    const cleanYear = Number(year);

    if (!cleanMake || !cleanModel) {
      setError('Please enter both vehicle make and model.');
      return;
    }
    if (!Number.isInteger(cleanYear) || cleanYear < 1970 || cleanYear > new Date().getFullYear() + 2) {
      setError('Please enter a valid manufacturing year (e.g. 2018).');
      return;
    }
    if (!cleanPlate) {
      setError('Please enter your Sri Lankan license plate (e.g. CAB-4582 or WP CAE-1234).');
      return;
    }

    const parsedMileage = initialMileage.trim()
      ? Number(initialMileage.replace(/,/g, '').trim())
      : null;
    if (parsedMileage !== null && (!Number.isFinite(parsedMileage) || parsedMileage < 0)) {
      setError('Mileage must be a valid positive number in km.');
      return;
    }

    const fullModel =
      chassis.trim() && !cleanModel.toLowerCase().includes(chassis.trim().toLowerCase())
        ? `${cleanModel} (${chassis.trim()})`
        : cleanModel;

    await onSubmit({
      make: cleanMake,
      model: fullModel.slice(0, 50),
      year: cleanYear,
      license_plate: cleanPlate.slice(0, 20),
      vin_number: vin.trim().toUpperCase().slice(0, 50),
      initial_mileage_km:
        editingVehicle?.initial_mileage_km !== null && editingVehicle?.initial_mileage_km !== undefined
          ? editingVehicle.initial_mileage_km
          : parsedMileage !== null
            ? Math.round(parsedMileage)
            : null,
      current_mileage_km: parsedMileage !== null ? Math.round(parsedMileage) : null,
    });
  };

  const stepIndex = step === 'brand' ? 1 : step === 'model' ? 2 : 3;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vehicle-picker-title"
    >
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-3">
            {step !== 'brand' && !editingVehicle && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStep(step === 'details' ? 'model' : 'brand');
                }}
                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-200/70 transition-colors"
                aria-label="Go back"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div>
              <h2 id="vehicle-picker-title" className="text-lg font-extrabold text-slate-900">
                {editingVehicle
                  ? 'Edit Vehicle'
                  : step === 'brand'
                    ? 'Select Vehicle Brand'
                    : step === 'model'
                      ? `Select ${selectedBrand?.brand || ''} Model`
                      : 'Vehicle & Odometer Details'}
              </h2>
              {!editingVehicle && (
                <p className="text-xs text-slate-500 mt-0.5">
                  Step {stepIndex} of 3 — Curated Sri Lankan Vehicle Selector
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stepper Bar (Add Mode) */}
        {!editingVehicle && (
          <div className="grid grid-cols-3 gap-1.5 px-6 pt-3 pb-1 bg-white">
            {[
              { id: 'brand', label: '1. Brand' },
              { id: 'model', label: '2. Model' },
              { id: 'details', label: '3. Plate & Mileage' },
            ].map((item, idx) => {
              const active = idx + 1 <= stepIndex;
              return (
                <div key={item.id} className="space-y-1">
                  <div
                    className={`h-1.5 rounded-full transition-colors ${
                      active ? 'bg-[#C2002F]' : 'bg-slate-200'
                    }`}
                  />
                  <span
                    className={`block text-[11px] font-semibold ${
                      active ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {step === 'brand' && (
            <div className="space-y-4">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search Toyota, Honda, Suzuki, Aqua, Vezel, Wagon R..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {filteredBrands.map((brand) => (
                  <button
                    key={brand.brand}
                    type="button"
                    onClick={() => handleSelectBrand(brand)}
                    className="group text-left p-3.5 rounded-xl border border-slate-200 hover:border-[#C2002F] hover:bg-rose-50/40 transition-all flex items-center justify-between"
                  >
                    <div>
                      <p className="font-bold text-slate-900 group-hover:text-[#C2002F] text-sm">
                        {brand.brand}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {brand.models.length} models · {brand.origin}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#C2002F]" />
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-500">Don&apos;t see your brand?</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBrand(null);
                    setSelectedModelOption(null);
                    setStep('details');
                  }}
                  className="text-xs font-bold text-[#C2002F] hover:underline"
                >
                  Enter Custom Vehicle →
                </button>
              </div>
            </div>
          )}

          {step === 'model' && selectedBrand && (
            <div className="space-y-4">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`Search ${selectedBrand.brand} models or chassis codes...`}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredModels.map((opt) => (
                  <button
                    key={opt.model}
                    type="button"
                    onClick={() => handleSelectModel(opt)}
                    className="group text-left p-3.5 rounded-xl border border-slate-200 hover:border-[#C2002F] hover:bg-rose-50/40 transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-slate-900 group-hover:text-[#C2002F] text-sm">
                        {selectedBrand.brand} {opt.model}
                      </p>
                      <span className="text-[11px] font-medium text-slate-400">
                        {opt.typicalYears}
                      </span>
                    </div>
                    {opt.popularVariants && opt.popularVariants.length > 0 && (
                      <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                        {opt.popularVariants.join(' · ')}
                      </p>
                    )}
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-500">Different {selectedBrand.brand} model?</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedModelOption(null);
                    setStep('details');
                  }}
                  className="text-xs font-bold text-[#C2002F] hover:underline"
                >
                  Type Custom Model →
                </button>
              </div>
            </div>
          )}

          {step === 'details' && (
            <form id="vehicle-details-form" onSubmit={handleFormSubmit} className="space-y-4">
              {selectedModelOption?.popularVariants && selectedModelOption.popularVariants.length > 0 && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    Chassis / Variant (Optional — Tap to Select)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {selectedModelOption.popularVariants.map((variant) => {
                      const active = chassis === variant;
                      return (
                        <button
                          key={variant}
                          type="button"
                          onClick={() => setChassis(active ? '' : variant)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5" />}
                          {variant}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Make / Brand *</span>
                  <input
                    type="text"
                    required
                    value={make}
                    onChange={(e) => setMake(e.target.value)}
                    placeholder="e.g. Toyota"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Model *</span>
                  <input
                    type="text"
                    required
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="e.g. Aqua, Vezel, Wagon R"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Year *</span>
                  <input
                    type="number"
                    required
                    min={1970}
                    max={new Date().getFullYear() + 2}
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="2018"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-slate-700">License Plate *</span>
                  <input
                    type="text"
                    required
                    value={plate}
                    onChange={(e) => setPlate(e.target.value.toUpperCase())}
                    placeholder="e.g. CAB-4582"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-slate-700">
                    Chassis / VIN Number (Optional)
                  </span>
                  <input
                    type="text"
                    value={vin}
                    onChange={(e) => setVin(e.target.value.toUpperCase())}
                    placeholder="e.g. NHP10-6123456"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-slate-700 inline-flex items-center gap-1">
                    <Gauge className="w-3.5 h-3.5 text-[#C2002F]" />
                    {editingVehicle ? 'Current Odometer (km)' : 'Initial / Current Mileage (km)'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={initialMileage}
                    onChange={(e) => setInitialMileage(e.target.value)}
                    placeholder="e.g. 68500"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                  />
                </label>
              </div>

              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {error}
                </div>
              )}

              {editingVehicle && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setStep('brand')}
                    className="text-xs font-semibold text-slate-500 hover:text-[#C2002F] inline-flex items-center gap-1"
                  >
                    <Car className="w-3.5 h-3.5" />
                    Pick from Sri Lankan Brand / Model catalog instead
                  </button>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Footer */}
        {step === 'details' && (
          <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-200/70 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="vehicle-details-form"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#C2002F] hover:bg-[#A00027] disabled:opacity-60 transition-colors shadow-sm"
            >
              {saving
                ? 'Saving...'
                : editingVehicle
                  ? 'Save Changes'
                  : 'Add Vehicle to Garage'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
