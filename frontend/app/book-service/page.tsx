'use client';

import React, { useState } from 'react';
import { 
  CalendarDays, 
  Car, 
  MapPin, 
  Wrench, 
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Calendar,
  Clock
} from 'lucide-react';
import Link from 'next/link';
import { useSiteSettings } from '@/context/SiteSettingsContext';

export default function BookServicePage() {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    vehicle: '',
    serviceCenter: '',
    serviceType: '',
    date: '',
    time: ''
  });
  const { convertPrice } = useSiteSettings();

  const vehicles = [
    { id: 'v1', name: '2022 Honda Civic', plate: 'CAS-9842' },
    { id: 'v2', name: '2019 Toyota RAV4', plate: 'WP-8234' },
  ];

  const serviceCenters = [
    { id: 'sc1', name: 'Downtown Auto Center', address: '123 Main St, Cityville' },
    { id: 'sc2', name: 'Northside Auto Clinic', address: '456 North Blvd, Townsville' },
  ];

  const serviceTypes = [
    { id: 'st1', name: 'Full Service & Oil Change', price: 120.00, hasPlus: false },
    { id: 'st2', name: 'Brake Inspection & Replacement', price: 85.00, hasPlus: true },
    { id: 'st3', name: 'General Diagnostic', price: 50.00, hasPlus: false },
  ];

  const availableTimes = ['09:00 AM', '10:30 AM', '01:00 PM', '03:30 PM'];

  const handleNext = () => setStep(s => Math.min(s + 1, 5));
  const handleBack = () => setStep(s => Math.max(s - 1, 1));

  const isStepValid = () => {
    switch (step) {
      case 1: return !!formData.vehicle;
      case 2: return !!formData.serviceCenter;
      case 3: return !!formData.serviceType;
      case 4: return !!formData.date && !!formData.time;
      default: return true;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-16 h-16 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <CalendarDays className="w-8 h-8" />
          </div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Book a Service</h1>
          <p className="text-slate-500 font-medium">Schedule your next maintenance or repair appointment online.</p>
        </div>

        {/* Stepper Indicator */}
        <div className="flex items-center justify-center gap-2 sm:gap-4 mb-8">
          {[1, 2, 3, 4, 5].map((s) => (
            <div key={s} className="flex items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                step === s ? 'bg-orange-500 text-white shadow-md' : 
                step > s ? 'bg-orange-100 text-orange-600' : 'bg-slate-200 text-slate-400'
              }`}>
                {step > s ? <CheckCircle2 className="w-4 h-4" /> : s}
              </div>
              {s < 5 && (
                <div className={`w-4 sm:w-8 h-1 mx-1 sm:mx-2 rounded-full transition-colors ${
                  step > s ? 'bg-orange-200' : 'bg-slate-200'
                }`} />
              )}
            </div>
          ))}
        </div>

        {/* Form Container */}
        <div className="bg-white rounded-3xl shadow-xl border border-slate-200/80 overflow-hidden">
          
          <div className="p-6 sm:p-10 min-h-[400px]">
            {/* Step 1: Vehicle */}
            {step === 1 && (
              <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                  <Car className="w-6 h-6 text-orange-500" />
                  Select Your Vehicle
                </h2>
                <div className="grid gap-4">
                  {vehicles.map(v => (
                    <button
                      key={v.id}
                      onClick={() => setFormData({...formData, vehicle: v.id})}
                      className={`p-5 rounded-2xl border-2 text-left transition-all flex justify-between items-center ${
                        formData.vehicle === v.id ? 'border-orange-500 bg-orange-50/50' : 'border-slate-100 hover:border-orange-200 bg-white'
                      }`}
                    >
                      <div>
                        <h3 className="font-bold text-slate-900 text-lg">{v.name}</h3>
                        <p className="text-slate-500 font-mono text-sm mt-1">{v.plate}</p>
                      </div>
                      <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                        formData.vehicle === v.id ? 'border-orange-500 bg-orange-500 text-white' : 'border-slate-300'
                      }`}>
                        {formData.vehicle === v.id && <CheckCircle2 className="w-4 h-4" />}
                      </div>
                    </button>
                  ))}
                  <button className="p-5 rounded-2xl border-2 border-dashed border-slate-200 text-center text-slate-500 hover:bg-slate-50 hover:text-slate-700 transition-colors font-bold">
                    + Add New Vehicle
                  </button>
                </div>
              </div>
            )}

            {/* Step 2: Location */}
            {step === 2 && (
              <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                  <MapPin className="w-6 h-6 text-orange-500" />
                  Choose a Service Center
                </h2>
                <div className="grid gap-4">
                  {serviceCenters.map(sc => (
                    <button
                      key={sc.id}
                      onClick={() => setFormData({...formData, serviceCenter: sc.id})}
                      className={`p-5 rounded-2xl border-2 text-left transition-all flex justify-between items-center ${
                        formData.serviceCenter === sc.id ? 'border-orange-500 bg-orange-50/50' : 'border-slate-100 hover:border-orange-200 bg-white'
                      }`}
                    >
                      <div>
                        <h3 className="font-bold text-slate-900 text-lg">{sc.name}</h3>
                        <p className="text-slate-500 text-sm mt-1">{sc.address}</p>
                      </div>
                      <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                        formData.serviceCenter === sc.id ? 'border-orange-500 bg-orange-500 text-white' : 'border-slate-300'
                      }`}>
                        {formData.serviceCenter === sc.id && <CheckCircle2 className="w-4 h-4" />}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Step 3: Service Type */}
            {step === 3 && (
              <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                  <Wrench className="w-6 h-6 text-orange-500" />
                  What do you need done?
                </h2>
                <div className="grid gap-4">
                  {serviceTypes.map(st => (
                    <button
                      key={st.id}
                      onClick={() => setFormData({...formData, serviceType: st.id})}
                      className={`p-5 rounded-2xl border-2 text-left transition-all flex justify-between items-center ${
                        formData.serviceType === st.id ? 'border-orange-500 bg-orange-50/50' : 'border-slate-100 hover:border-orange-200 bg-white'
                      }`}
                    >
                      <div>
                        <h3 className="font-bold text-slate-900 text-lg">{st.name}</h3>
                        <p className="text-emerald-600 font-bold text-sm mt-1">
                          {convertPrice(st.price).formatted}{st.hasPlus ? '+' : ''}
                        </p>
                      </div>
                      <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                        formData.serviceType === st.id ? 'border-orange-500 bg-orange-500 text-white' : 'border-slate-300'
                      }`}>
                        {formData.serviceType === st.id && <CheckCircle2 className="w-4 h-4" />}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Step 4: Date & Time */}
            {step === 4 && (
              <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                  <Calendar className="w-6 h-6 text-orange-500" />
                  Select Date & Time
                </h2>
                
                <div className="space-y-4">
                  <label className="block text-sm font-bold text-slate-700">Preferred Date</label>
                  <input 
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({...formData, date: e.target.value})}
                    className="w-full p-4 border border-slate-200 rounded-xl focus:border-orange-500 focus:ring-1 focus:ring-orange-500 outline-none text-slate-700 font-medium"
                  />
                </div>

                {formData.date && (
                  <div className="space-y-4 pt-4">
                    <label className="block text-sm font-bold text-slate-700">Available Times</label>
                    <div className="grid grid-cols-2 gap-3">
                      {availableTimes.map(time => (
                        <button
                          key={time}
                          onClick={() => setFormData({...formData, time})}
                          className={`p-4 rounded-xl border-2 text-center transition-all font-bold ${
                            formData.time === time ? 'border-orange-500 bg-orange-50 text-orange-700' : 'border-slate-100 hover:border-orange-200 bg-white text-slate-600'
                          }`}
                        >
                          <div className="flex items-center justify-center gap-2">
                            <Clock className="w-4 h-4" />
                            {time}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step 5: Confirmation */}
            {step === 5 && (
              <div className="text-center space-y-6 animate-in zoom-in-95 duration-500 py-8">
                <div className="w-24 h-24 bg-emerald-100 text-emerald-500 rounded-full flex items-center justify-center mx-auto shadow-inner">
                  <CheckCircle2 className="w-12 h-12" />
                </div>
                <h2 className="text-3xl font-black text-slate-900">Booking Confirmed!</h2>
                <p className="text-slate-500 font-medium max-w-sm mx-auto leading-relaxed">
                  Your appointment has been successfully scheduled. We've sent a confirmation email with the details.
                </p>
                <div className="bg-slate-50 p-6 rounded-2xl max-w-sm mx-auto text-left space-y-3 border border-slate-100">
                  <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                    <span className="text-slate-500 text-xs font-bold uppercase">Date & Time</span>
                    <span className="text-slate-900 font-bold">{formData.date} at {formData.time}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 text-xs font-bold uppercase">Service Center</span>
                    <span className="text-slate-900 font-bold text-right">{serviceCenters.find(sc => sc.id === formData.serviceCenter)?.name}</span>
                  </div>
                </div>
              </div>
            )}

          </div>

          {/* Footer Controls */}
          {step < 5 && (
            <div className="bg-slate-50 border-t border-slate-200/80 p-6 flex justify-between items-center">
              <button
                onClick={handleBack}
                disabled={step === 1}
                className="px-6 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-200 hover:text-slate-700 transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                <ChevronLeft className="w-4 h-4" /> Back
              </button>
              
              <button
                onClick={handleNext}
                disabled={!isStepValid()}
                className="px-8 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold transition-all disabled:opacity-50 disabled:hover:bg-orange-500 flex items-center gap-2 shadow-lg shadow-orange-500/25"
              >
                {step === 4 ? 'Confirm Booking' : 'Next Step'} <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
          {step === 5 && (
            <div className="bg-slate-50 border-t border-slate-200/80 p-6 flex justify-center">
              <Link href="/" className="px-8 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold transition-all">
                Return to Dashboard
              </Link>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
