'use client';

import React, { useState, useEffect } from 'react';
import { 
  Car, 
  Plus, 
  User, 
  Search,
  PackagePlus,
  X,
  Wrench,
  ChevronDown,
  Check
} from 'lucide-react';
import { toast } from 'react-toastify';
import Link from 'next/link';
import { fetchBrands, fetchModelsByBrand, fetchVariantsByModel, fetchServiceTypes, Entity } from '@/services/apiEntities';

const SearchableSelect = ({ 
  options, 
  value, 
  onChange, 
  placeholder, 
  disabled = false,
  showPopular = false 
}: { 
  options: Entity[], 
  value: string, 
  onChange: (val: string) => void, 
  placeholder: string, 
  disabled?: boolean,
  showPopular?: boolean
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filteredOptions = options.filter(opt => opt.name.toLowerCase().includes(search.toLowerCase()));
  const popularOptions = showPopular ? filteredOptions.filter(opt => opt.is_popular) : [];
  const otherOptions = showPopular ? filteredOptions.filter(opt => !opt.is_popular) : filteredOptions;

  const selectedOpt = options.find(o => o.slug === value);

  return (
    <div className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm outline-hidden font-medium bg-white disabled:opacity-50 flex items-center justify-between"
      >
        <span className={selectedOpt ? 'text-slate-900' : 'text-slate-500 truncate'}>
          {selectedOpt ? selectedOpt.name : placeholder}
        </span>
        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
      </button>

      {isOpen && !disabled && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)}></div>
          <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-60 flex flex-col overflow-hidden">
            <div className="p-2 border-b border-slate-100 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-2.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  autoFocus
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search..."
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-hidden focus:border-orange-500"
                />
              </div>
            </div>
            <div className="overflow-y-auto flex-1 p-1">
              {showPopular && popularOptions.length > 0 && (
                <div className="mb-2">
                  <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Popular</div>
                  {popularOptions.map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => { onChange(opt.slug); setIsOpen(false); setSearch(''); }}
                      className={`w-full text-left px-2 py-1.5 rounded-lg text-sm flex items-center justify-between ${value === opt.slug ? 'bg-orange-50 text-orange-600 font-bold' : 'hover:bg-slate-50 text-slate-700'}`}
                    >
                      {opt.name}
                      {value === opt.slug && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  ))}
                </div>
              )}
              {showPopular && popularOptions.length > 0 && otherOptions.length > 0 && (
                <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">All Options</div>
              )}
              {otherOptions.length === 0 && (!showPopular || popularOptions.length === 0) ? (
                <div className="px-3 py-4 text-center text-sm text-slate-500">No results found</div>
              ) : (
                otherOptions.map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => { onChange(opt.slug); setIsOpen(false); setSearch(''); }}
                    className={`w-full text-left px-2 py-1.5 rounded-lg text-sm flex items-center justify-between ${value === opt.slug ? 'bg-orange-50 text-orange-600 font-bold' : 'hover:bg-slate-50 text-slate-700'}`}
                  >
                    {opt.name}
                    {value === opt.slug && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default function WorkshopJobsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newJobData, setNewJobData] = useState({
    license_plate: '',
    customer: '',
    service_type: '',
    technician: '',
    urgency: 'standard'
  });
  
  const [makes, setMakes] = useState<Entity[]>([]);
  const [models, setModels] = useState<Entity[]>([]);
  const [variants, setVariants] = useState<Entity[]>([]);
  const [serviceTypes, setServiceTypes] = useState<Entity[]>([]);
  
  const [selectedMake, setSelectedMake] = useState<string>('');
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [selectedVariant, setSelectedVariant] = useState<string>('');

  useEffect(() => {
    const loadInitialData = async () => {
      try {
        const [makesData, serviceTypesData] = await Promise.all([
          fetchBrands({ no_page: 'true' }),
          fetchServiceTypes({ no_page: 'true' })
        ]);
        setMakes(makesData);
        // Map ServiceTypes to look like Entity for SearchableSelect
        setServiceTypes(serviceTypesData.map(st => ({
          ...st,
          slug: st.name
        })));
      } catch (err) {
        console.error('Failed to fetch initial data', err);
      }
    };
    loadInitialData();
  }, []);

  useEffect(() => {
    if (selectedMake) {
      const loadModels = async () => {
        try {
          const data = await fetchModelsByBrand(selectedMake, { no_page: 'true' });
          setModels(data);
          setSelectedModel('');
          setVariants([]);
          setSelectedVariant('');
        } catch (err) {
          console.error(err);
        }
      };
      loadModels();
    }
  }, [selectedMake]);

  useEffect(() => {
    if (selectedModel) {
      const loadVariants = async () => {
        try {
          const data = await fetchVariantsByModel(selectedModel, { no_page: 'true' });
          setVariants(data);
          setSelectedVariant('');
        } catch (err) {
          console.error(err);
        }
      };
      loadVariants();
    }
  }, [selectedModel]);

  const handleCreateJob = (e: React.FormEvent) => {
    e.preventDefault();
    toast.success('Vehicle ticket created successfully!');
    setIsModalOpen(false);
    // Real implementation would submit to backend
  };

  // Mock data for initial UI
  const jobs = [
    {
      id: 'JOB-2024-001',
      vehicle: 'Honda Civic',
      license_plate: 'CAS-9842',
      customer: 'Alex Johnson',
      service_type: 'Full Service & Oil Change',
      status: 'In Progress',
      technician: 'Mike Smith'
    },
    {
      id: 'JOB-2024-002',
      vehicle: 'Toyota Corolla',
      license_plate: 'WP-8234',
      customer: 'Sarah Connor',
      service_type: 'Brake Pad Replacement',
      status: 'Pending',
      technician: 'John Doe'
    }
  ];

  const filteredJobs = jobs.filter(j => 
    j.vehicle.toLowerCase().includes(searchQuery.toLowerCase()) || 
    j.license_plate.toLowerCase().includes(searchQuery.toLowerCase()) ||
    j.customer.toLowerCase().includes(searchQuery.toLowerCase()) ||
    j.id.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getStatusBadge = (status: string) => {
    if (status === 'In Progress') {
      return <span className="bg-orange-100 text-orange-800 font-bold text-[10px] uppercase tracking-wider px-2 py-1 rounded-md">{status}</span>;
    }
    return <span className="bg-slate-100 text-slate-800 font-bold text-[10px] uppercase tracking-wider px-2 py-1 rounded-md">{status}</span>;
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-3xl p-6 lg:p-8 text-white shadow-xl border border-slate-800/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 flex items-center justify-center text-white shadow-lg shadow-orange-500/25 shrink-0">
            <Car className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl lg:text-3xl font-black tracking-tight">Active Workshop Jobs</h1>
            <p className="text-slate-400 text-sm mt-1">
              Track vehicle repair tickets, assigned technicians, and linked part requisitions.
            </p>
          </div>
        </div>

        <button 
          onClick={() => setIsModalOpen(true)}
          className="px-5 py-3 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 text-white font-bold text-xs shadow-lg shadow-orange-500/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-2 shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Vehicle Ticket
        </button>
      </div>

      {/* Controls */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
          <input 
            type="text" 
            placeholder="Search vehicle, plate, job ID, or customer..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500"
          />
        </div>

        <div className="text-xs font-bold text-slate-500">
          {filteredJobs.length} Active Tickets
        </div>
      </div>

      {/* Workshop Job Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredJobs.map((job) => (
          <div key={job.id} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="font-mono text-xs font-extrabold text-orange-600 bg-orange-50 px-2 py-0.5 rounded">
                {job.id}
              </span>
              {getStatusBadge(job.status)}
            </div>

            <div>
              <div className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Car className="w-4 h-4 text-slate-400 shrink-0" />
                {job.vehicle}
              </div>
              <div className="text-xs font-semibold text-slate-500 mt-1 flex items-center gap-2">
                <span className="bg-slate-100 px-2 py-0.5 rounded text-slate-800 font-mono">{job.license_plate}</span>
                <span>• {job.customer}</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-1">
              <div className="font-bold text-slate-800">{job.service_type}</div>
              <div className="text-slate-500 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-400" />
                Assigned Tech: <strong className="text-slate-700">{job.technician}</strong>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between gap-2">
              <Link 
                href={`/portal/service-center`}
                className="w-full text-center px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <PackagePlus className="w-3.5 h-3.5 text-orange-400" />
                Order Parts for Job
              </Link>
            </div>
          </div>
        ))}
      </div>

      {/* New Ticket Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl overflow-hidden border border-slate-200">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-900 text-white">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-500/20 border border-orange-500/30 flex items-center justify-center text-orange-400 font-bold">
                  <Wrench className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold">New Vehicle Ticket</h3>
                  <p className="text-slate-400 text-xs">Create a new repair job for the workshop</p>
                </div>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="p-2 hover:bg-slate-800 rounded-xl transition-colors text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleCreateJob} className="p-6 space-y-5">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                <div className="flex items-center gap-2 mb-4">
                  <Car className="w-5 h-5 text-orange-500" />
                  <h4 className="text-sm font-bold text-slate-800">Select Vehicle</h4>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <span className="bg-slate-800 text-white w-4 h-4 rounded-full flex items-center justify-center text-[10px]">1</span> 
                      Make *
                    </label>
                    <SearchableSelect
                      options={makes}
                      value={selectedMake}
                      onChange={setSelectedMake}
                      placeholder="Select Make"
                      showPopular={true}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <span className="bg-slate-800 text-white w-4 h-4 rounded-full flex items-center justify-center text-[10px]">2</span> 
                      Model *
                    </label>
                    <SearchableSelect
                      options={models}
                      value={selectedModel}
                      onChange={setSelectedModel}
                      placeholder="Select Model"
                      disabled={!selectedMake}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <span className="bg-slate-800 text-white w-4 h-4 rounded-full flex items-center justify-center text-[10px]">3</span> 
                      Motor
                    </label>
                    <SearchableSelect
                      options={variants}
                      value={selectedVariant}
                      onChange={setSelectedVariant}
                      placeholder="Select Motor"
                      disabled={!selectedModel || variants.length === 0}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">License Plate *</label>
                <input
                    type="text"
                    required
                    value={newJobData.license_plate}
                    onChange={e => setNewJobData({...newJobData, license_plate: e.target.value})}
                    placeholder="e.g. CAS-9842"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500 outline-hidden font-medium"
                  />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5 col-span-2 sm:col-span-1">
                  <label className="text-xs font-bold text-slate-700">Customer Name *</label>
                  <input
                    type="text"
                    required
                    value={newJobData.customer}
                    onChange={e => setNewJobData({...newJobData, customer: e.target.value})}
                    placeholder="John Doe"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500 outline-hidden font-medium"
                  />
                </div>
                <div className="space-y-1.5 col-span-2 sm:col-span-1">
                  <label className="text-xs font-bold text-slate-700">Service Type *</label>
                  <SearchableSelect
                    options={serviceTypes}
                    value={newJobData.service_type}
                    onChange={(val) => setNewJobData({...newJobData, service_type: val})}
                    placeholder="Select Service Type"
                    showPopular={false}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Assigned Technician *</label>
                <input
                  type="text"
                  required
                  value={newJobData.technician}
                  onChange={e => setNewJobData({...newJobData, technician: e.target.value})}
                  placeholder="Technician Name"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500 outline-hidden font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Urgency</label>
                <select
                  value={newJobData.urgency}
                  onChange={e => setNewJobData({...newJobData, urgency: e.target.value})}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500 outline-hidden font-medium bg-white"
                >
                  <option value="standard">Standard / Normal</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 text-sm font-black text-white bg-orange-500 hover:bg-orange-600 rounded-xl shadow-lg shadow-orange-500/30 transition-all active:scale-95"
                >
                  Create Ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
