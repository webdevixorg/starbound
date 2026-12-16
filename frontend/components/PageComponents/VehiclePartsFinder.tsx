'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { fetchBrands, fetchModelsByBrand, fetchVariantsByModel, Entity } from '@/services/apiEntities';
import { useSelectedVehicle } from '@/context/VehicleContext';
import { SRI_LANKA_FLEET_FALLBACK } from '@/config/brand';

interface VehiclePartsFinderProps {
  onClose?: () => void;
  isModal?: boolean;
  variant?: 'card' | 'bar';
}

const FALLBACK_BRANDS = Object.keys(SRI_LANKA_FLEET_FALLBACK);

export default function VehiclePartsFinder({
  onClose,
  isModal = false,
  variant = 'card',
}: VehiclePartsFinderProps = {}) {
  const router = useRouter();
  const { selectedVehicle, setSelectedVehicle, clearSelectedVehicle } = useSelectedVehicle();

  // Selection states
  const [selectedBrand, setSelectedBrand] = useState('Toyota');
  const [selectedModel, setSelectedModel] = useState('');
  const [selectedEngine, setSelectedEngine] = useState('');
  const initialSynced = useRef(false);

  // Sync from saved storage on mount
  useEffect(() => {
    if (selectedVehicle && !initialSynced.current) {
      initialSynced.current = true;
      if (selectedVehicle.brand) setSelectedBrand(selectedVehicle.brand);
      if (selectedVehicle.model) setSelectedModel(selectedVehicle.model);
      if (selectedVehicle.chassisCode || selectedVehicle.engine) {
        setSelectedEngine(selectedVehicle.chassisCode || selectedVehicle.engine || '');
      }
    }
  }, [selectedVehicle]);

  // Search keyword inside finder
  const [finderSearchText, setFinderSearchText] = useState('');
  const [showSearchSuggestions, setShowSearchSuggestions] = useState(false);

  // Available lists (pre-seeded with Sri Lanka fleet fallback for instant UX)
  const [availableBrands, setAvailableBrands] = useState<string[]>(FALLBACK_BRANDS);
  const [availableModels, setAvailableModels] = useState<string[]>(
    Object.keys(SRI_LANKA_FLEET_FALLBACK.Toyota || {})
  );
  const [availableEngines, setAvailableEngines] = useState<string[]>([]);
  const [fullEntityTree, setFullEntityTree] = useState<Entity[]>([]);
  
  const popularBrands = useMemo(() => {
    const apiPopular = fullEntityTree
      .filter((brand) => brand.is_popular)
      .map((brand) => ({ label: brand.name, brand: brand.name }));

    const base =
      apiPopular.length > 0
        ? apiPopular
        : FALLBACK_BRANDS.map((name) => ({ label: name, brand: name }));

    // Prioritize Sri Lanka's primary 4 vehicle makes first
    const topTier = ['Toyota', 'Honda', 'Nissan', 'Suzuki', 'Mitsubishi'];
    return [...base].sort((a, b) => {
      const indexA = topTier.indexOf(a.brand);
      const indexB = topTier.indexOf(b.brand);
      if (indexA !== -1 && indexB !== -1) return indexA - indexB;
      if (indexA !== -1) return -1;
      if (indexB !== -1) return 1;
      return a.brand.localeCompare(b.brand);
    });
  }, [fullEntityTree]);

  // Assistance modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [customVin, setCustomVin] = useState('');
  const [customModel, setCustomModel] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [inquirySent, setInquirySent] = useState(false);

  const searchBoxRef = useRef<HTMLDivElement>(null);

  // Close search suggestions dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowSearchSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Initialize brands from API (gracefully retaining Sri Lankan fleet fallback)
  useEffect(() => {
    fetchBrands({ no_page: true })
      .then((entities: Entity[]) => {
        setFullEntityTree(entities || []);
        if (entities && entities.length > 0) {
          const apiBrands = entities.map((b) => b.name);
          const merged = Array.from(new Set([...FALLBACK_BRANDS, ...apiBrands]));
          setAvailableBrands(merged);
        } else {
          setAvailableBrands(FALLBACK_BRANDS);
        }
      })
      .catch(() => {
        setAvailableBrands(FALLBACK_BRANDS);
      });
  }, []);

  // Update models when brand changes
  useEffect(() => {
    if (!selectedBrand) {
      setAvailableModels([]);
      setSelectedModel('');
      setAvailableEngines([]);
      setSelectedEngine('');
      return;
    }

    const fallbackModels = Object.keys(SRI_LANKA_FLEET_FALLBACK[selectedBrand] || {});

    const brandEntity = fullEntityTree.find((b) => b.name === selectedBrand);
    if (brandEntity && brandEntity.children && brandEntity.children.length > 0) {
      const modelsList = brandEntity.children.map((c) => c.name);
      setAvailableModels(modelsList);
      setSelectedModel((prev) => (prev && modelsList.includes(prev) ? prev : modelsList[0] || ''));
    } else {
      fetchModelsByBrand(selectedBrand.toLowerCase().replace(/[^a-z0-9]/g, '-'))
        .then((entities) => {
          if (entities && entities.length > 0) {
            const list = entities.map((m) => m.name);
            setAvailableModels(list);
            setSelectedModel((prev) => (prev && list.includes(prev) ? prev : list[0] || ''));
          } else {
            setAvailableModels(fallbackModels);
            setSelectedModel((prev) =>
              prev && fallbackModels.includes(prev) ? prev : fallbackModels[0] || ''
            );
          }
        })
        .catch(() => {
          setAvailableModels(fallbackModels);
          setSelectedModel((prev) =>
            prev && fallbackModels.includes(prev) ? prev : fallbackModels[0] || ''
          );
        });
    }
  }, [selectedBrand, fullEntityTree]);

  // Update chassis / engine variants when model changes
  useEffect(() => {
    if (!selectedBrand || !selectedModel) {
      setAvailableEngines([]);
      setSelectedEngine('');
      return;
    }

    const fallbackVariants =
      SRI_LANKA_FLEET_FALLBACK[selectedBrand]?.[selectedModel] || [];

    const brandEntity = fullEntityTree.find((b) => b.name === selectedBrand);
    const modelEntity = brandEntity?.children?.find((m) => m.name === selectedModel);
    
    if (modelEntity && modelEntity.children && modelEntity.children.length > 0) {
      const enginesList = modelEntity.children.map((c) => c.name);
      setAvailableEngines(enginesList);
      setSelectedEngine((prev) => (prev && enginesList.includes(prev) ? prev : enginesList[0] || ''));
    } else {
      fetchVariantsByModel(selectedModel.toLowerCase().replace(/[^a-z0-9]/g, '-'))
        .then((entities) => {
          if (entities && entities.length > 0) {
            const list = entities.map((m) => m.name);
            setAvailableEngines(list);
            setSelectedEngine((prev) => (prev && list.includes(prev) ? prev : list[0] || ''));
          } else {
            setAvailableEngines(fallbackVariants);
            setSelectedEngine((prev) =>
              prev && fallbackVariants.includes(prev) ? prev : fallbackVariants[0] || ''
            );
          }
        })
        .catch(() => {
          setAvailableEngines(fallbackVariants);
          setSelectedEngine((prev) =>
            prev && fallbackVariants.includes(prev) ? prev : fallbackVariants[0] || ''
          );
        });
    }
  }, [selectedBrand, selectedModel, fullEntityTree]);

  // Flattened vehicle index for instant universal searching
  const flattenedVehicles = useMemo(() => {
    const list: Array<{
      brand: string;
      model: string;
      engine: string;
      searchKey: string;
    }> = [];

    if (fullEntityTree.length > 0) {
      fullEntityTree.forEach((brand) => {
        if (brand.children) {
          brand.children.forEach((model) => {
            if (model.children && model.children.length > 0) {
              model.children.forEach((variant) => {
                list.push({
                  brand: brand.name,
                  model: model.name,
                  engine: variant.name,
                  searchKey: `${brand.name} ${model.name} ${variant.name}`.toLowerCase(),
                });
              });
            } else {
              list.push({
                brand: brand.name,
                model: model.name,
                engine: '',
                searchKey: `${brand.name} ${model.name}`.toLowerCase(),
              });
            }
          });
        }
      });
    } else {
      Object.entries(SRI_LANKA_FLEET_FALLBACK).forEach(([brand, models]) => {
        Object.entries(models).forEach(([model, variants]) => {
          variants.forEach((variant) => {
            list.push({
              brand,
              model,
              engine: variant,
              searchKey: `${brand} ${model} ${variant}`.toLowerCase(),
            });
          });
        });
      });
    }

    return list;
  }, [fullEntityTree]);

  // Filtered live search suggestions
  const liveSearchResults = useMemo(() => {
    const clean = finderSearchText.trim().toLowerCase();
    if (!clean) return [];
    return flattenedVehicles
      .filter((v) => v.searchKey.includes(clean))
      .slice(0, 8);
  }, [finderSearchText, flattenedVehicles]);

  const handleSelectSearchResult = (result: {
    brand: string;
    model: string;
    engine: string;
  }) => {
    setSelectedBrand(result.brand);
    setSelectedModel(result.model);
    setSelectedEngine(result.engine);
    setSelectedVehicle({
      brand: result.brand,
      model: result.model,
      engine: result.engine,
      chassisCode: result.engine,
    });
    setFinderSearchText('');
    setShowSearchSuggestions(false);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedBrand && selectedModel) {
      setSelectedVehicle({
        brand: selectedBrand,
        model: selectedModel,
        engine: selectedEngine,
        chassisCode: selectedEngine,
      });
    }
    const queryParams = new URLSearchParams();
    if (selectedBrand) queryParams.set('brand', selectedBrand);
    if (selectedModel) queryParams.set('model', selectedModel);
    if (selectedEngine && !selectedEngine.startsWith('All Engine')) {
      queryParams.set('engine', selectedEngine);
    }
    const shortModel = selectedModel ? selectedModel.split('(')[0].trim() : '';
    const searchKeyword = [selectedBrand, shortModel].filter(Boolean).join(' ');
    if (searchKeyword) {
      queryParams.set('query', searchKeyword);
    }
    router.push(`/shop?${queryParams.toString()}`);
    onClose?.();
  };

  const handleInstantDirectSearch = (keyword: string) => {
    if (!keyword.trim()) return;
    router.push(`/shop?query=${encodeURIComponent(keyword.trim())}`);
    onClose?.();
  };

  const handleInquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setInquirySent(true);
    setTimeout(() => {
      setIsModalOpen(false);
      setInquirySent(false);
      setCustomVin('');
      setCustomModel('');
      setContactEmail('');
    }, 2500);
  };

  const [activeTab, setActiveTab] = useState<'dropdown' | 'quicksearch'>('dropdown');

  const assistanceModal = isModalOpen && (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-[#0F172A]/45 backdrop-blur-sm animate-fade-in"
      onClick={() => setIsModalOpen(false)}
    >
      <div
        className="bg-white/95 backdrop-blur-xl rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-[#DCE4EE] text-[#0F172A] relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setIsModalOpen(false)}
          className="absolute top-5 right-5 p-2 text-slate-400 hover:text-[#0F172A] rounded-full hover:bg-[#E8EEF5] transition-colors"
          aria-label="Close modal"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-2xl bg-[#FFF0F3] border border-[#FF003E]/30 text-[#C2002F] flex items-center justify-center font-bold">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 19H5a2 2 0 01-2-2V7a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2zM9 19v-4a2 2 0 012-2h2a2 2 0 012 2v4M9 9h.01M15 9h.01" />
            </svg>
          </div>
          <div>
            <h3 className="font-heading text-xl font-extrabold text-[#0B1320]">Vehicle Parts Assistance</h3>
            <p className="text-xs text-[#475569]">We will verify the exact OEM part for your chassis/VIN</p>
          </div>
        </div>

        {inquirySent ? (
          <div className="py-8 text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-[#EFF8E9] border border-[#5CAA2E]/40 text-[#2E6B12] flex items-center justify-center mx-auto text-xl font-bold">
              ✓
            </div>
            <h4 className="font-bold text-[#0B1320] text-base">Inquiry Submitted!</h4>
            <p className="text-xs text-[#475569]">Our automotive specialists will verify your part fitment and reach out shortly.</p>
          </div>
        ) : (
          <form onSubmit={handleInquirySubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334155] mb-1">
                Chassis Number or VIN (Optional)
              </label>
              <input
                type="text"
                value={customVin}
                onChange={(e) => setCustomVin(e.target.value)}
                placeholder="e.g. RU3-1029384, NZT260-01928, or WBA1J..."
                className="w-full px-4 py-2.5 text-sm bg-[#F4F7FB] border border-[#DCE3EC] rounded-xl text-[#0B1320] focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] focus:bg-white outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334155] mb-1">
                Vehicle Make, Model &amp; Year <span className="text-[#ff003eeb]">*</span>
              </label>
              <input
                type="text"
                value={customModel}
                onChange={(e) => setCustomModel(e.target.value)}
                required
                placeholder="e.g. Toyota Premio 2018, Honda Vezel RU3 2016, or Suzuki Wagon R 2017"
                className="w-full px-4 py-2.5 text-sm bg-[#F4F7FB] border border-[#DCE3EC] rounded-xl text-[#0B1320] focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] focus:bg-white outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334155] mb-1">
                Your Contact Email / Phone <span className="text-[#ff003eeb]">*</span>
              </label>
              <input
                type="text"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                required
                placeholder="e.g. name@example.com or +94 77 123 4567"
                className="w-full px-4 py-2.5 text-sm bg-[#F4F7FB] border border-[#DCE3EC] rounded-xl text-[#0B1320] focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] focus:bg-white outline-none transition-all"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full py-3 px-6 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] text-white font-heading font-bold text-xs uppercase tracking-wider shadow-xs transition-all"
              >
                Request Part Fitment Assistance
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );

  if (variant === 'bar') {
    return (
      <div className="w-full">
        <div className="glass-panel rounded-2xl p-4 sm:p-5 text-[#0B1320] relative">
          <form onSubmit={handleSearch} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
              {/* Make */}
              <div className="lg:col-span-3">
                <label className="block text-[11px] font-bold text-[#334155] uppercase tracking-wider mb-1">
                  1. Make
                </label>
                <div className="relative">
                  <select
                    value={selectedBrand}
                    onChange={(e) => setSelectedBrand(e.target.value)}
                    aria-label="Select vehicle make"
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-semibold bg-[#F4F7FB] hover:bg-white border border-[#DCE3EC] rounded-xl text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] focus:bg-white transition-all appearance-none cursor-pointer"
                  >
                    <option value="" disabled>Select Make</option>
                    {availableBrands.map((brand) => (
                      <option key={brand} value={brand} className="bg-white text-[#0B1320]">
                        {brand}
                      </option>
                    ))}
                  </select>
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Model */}
              <div className="lg:col-span-3">
                <label className="block text-[11px] font-bold text-[#334155] uppercase tracking-wider mb-1">
                  2. Model
                </label>
                <div className="relative">
                  <select
                    value={selectedModel}
                    onChange={(e) => {
                      const newModel = e.target.value;
                      setSelectedModel(newModel);
                      if (selectedBrand && newModel) {
                        setSelectedVehicle({
                          brand: selectedBrand,
                          model: newModel,
                          engine: selectedEngine,
                          chassisCode: selectedEngine,
                        });
                      }
                    }}
                    disabled={!selectedBrand}
                    aria-label="Select vehicle model"
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-semibold bg-[#F4F7FB] hover:bg-white border border-[#DCE3EC] rounded-xl text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] focus:bg-white transition-all appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <option value="" disabled>Select Model</option>
                    {availableModels.map((model) => (
                      <option key={model} value={model} className="bg-white text-[#0B1320]">
                        {model}
                      </option>
                    ))}
                  </select>
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Chassis / Year */}
              <div className="lg:col-span-3">
                <label className="block text-[11px] font-bold text-[#334155] uppercase tracking-wider mb-1">
                  3. Chassis / Year
                </label>
                <div className="relative">
                  <select
                    value={selectedEngine}
                    onChange={(e) => {
                      const newEngine = e.target.value;
                      setSelectedEngine(newEngine);
                      if (selectedBrand && selectedModel) {
                        setSelectedVehicle({
                          brand: selectedBrand,
                          model: selectedModel,
                          engine: newEngine,
                          chassisCode: newEngine,
                        });
                      }
                    }}
                    disabled={!selectedModel}
                    aria-label="Select chassis or year"
                    className="w-full px-3.5 py-2.5 font-mono text-xs sm:text-sm font-medium bg-[#F4F7FB] hover:bg-white border border-[#DCE3EC] rounded-xl text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] focus:bg-white transition-all appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <option value="" disabled>Select Chassis / Year</option>
                    {availableEngines.map((engine) => (
                      <option key={engine} value={engine} className="bg-white text-[#0B1320]">
                        {engine}
                      </option>
                    ))}
                  </select>
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Submit CTA */}
              <div className="lg:col-span-3">
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 h-[42px] rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] active:scale-[0.99] text-white font-heading font-bold text-xs uppercase tracking-wider transition-all shadow-xs flex items-center justify-center gap-2 group"
                >
                  <span>Find Compatible Parts</span>
                  <svg className="w-4 h-4 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Bottom Quick Makes + Saved Vehicle + Help Link */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#E8EEF5]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] uppercase font-bold text-[#475569] whitespace-nowrap mr-0.5">
                  Sri Lanka Fleet:
                </span>
                {popularBrands.slice(0, 5).map((preset) => (
                  <button
                    key={preset.brand}
                    type="button"
                    onClick={() => setSelectedBrand(preset.brand)}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all whitespace-nowrap ${
                      selectedBrand === preset.brand
                        ? 'bg-[#0B192C] border-[#0B192C] text-white shadow-2xs'
                        : 'bg-[#F4F7FB] border-[#DCE3EC] text-[#334155] hover:bg-[#FFF0F3] hover:border-[#ff003eeb] hover:text-[#C2002F]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 ml-auto">
                {selectedVehicle && (
                  <div className="flex items-center gap-1.5 text-[11px] text-[#2E6B12] font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#5CAA2E]" />
                    <span>
                      Active: <strong className="text-[#0B1320]">{selectedVehicle.brand} {selectedVehicle.model.split('(')[0].trim()}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={clearSelectedVehicle}
                      className="text-[10px] text-slate-500 hover:text-[#C2002F] font-bold ml-1 hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setIsModalOpen(true)}
                  className="text-[11px] font-bold uppercase tracking-wider text-[#C2002F] hover:text-[#0B1320] hover:underline transition-colors flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Can&rsquo;t find your car?</span>
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>
          </form>
        </div>

        {assistanceModal}
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col justify-center">
      <div
        className={`bg-white/95 backdrop-blur-xl rounded-2xl p-5 sm:p-6 text-[#0B1320] relative h-full flex flex-col justify-between transition-shadow duration-300 ${
          isModal
            ? 'shadow-2xl border border-[#DCE3EC]'
            : 'shadow-glass hover:shadow-glass-hover border border-[#DCE3EC] overflow-hidden'
        }`}
      >
        {/* Subtle decorative background gradient */}
        <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
          <div className="absolute -right-16 -top-16 w-64 h-64 bg-[#FF003E]/5 rounded-full blur-3xl" />
          <div className="absolute -left-16 -bottom-16 w-64 h-64 bg-[#00D4FF]/6 rounded-full blur-3xl" />
        </div>

        {/* Top Header */}
        <div className="relative z-10 border-b border-[#E8EEF5] pb-3 mb-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#FFF0F3] text-[#C2002F] border border-[#FF003E]/30 flex items-center justify-center shadow-2xs shrink-0">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M19 19H5a2 2 0 01-2-2V7a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2zM9 19v-4a2 2 0 012-2h2a2 2 0 012 2v4M9 9h.01M15 9h.01"
                  />
                </svg>
              </div>
              <div>
                <h2 className="font-heading text-base sm:text-lg font-extrabold uppercase tracking-tight text-[#0B1320]">
                  Find Car Parts
                </h2>
                <p className="text-[11px] text-[#475569] font-medium">
                  Guaranteed fitment for your chassis
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-[#2E6B12] font-semibold bg-[#EFF8E9] px-2.5 py-1 rounded-full border border-[#5CAA2E]/35">
                <span className="w-1.5 h-1.5 rounded-full bg-[#5CAA2E]" />
                Fitment Guarantee
              </div>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 text-slate-400 hover:text-[#0B1320] hover:bg-[#FFF0F3] rounded-full transition-colors"
                  aria-label="Close Part Finder"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="mt-3.5 grid grid-cols-2 p-1 bg-[#E8EEF5]/90 rounded-xl border border-[#DCE3EC]">
            <button
              type="button"
              onClick={() => setActiveTab('dropdown')}
              className={`py-1.5 px-3 rounded-lg text-xs font-bold uppercase tracking-wider transition-all duration-200 flex items-center justify-center gap-1.5 ${
                activeTab === 'dropdown'
                  ? 'bg-[#ff003eeb] text-white shadow-2xs'
                  : 'text-[#475569] hover:text-[#C2002F]'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
              </svg>
              <span>By Vehicle</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('quicksearch')}
              className={`py-1.5 px-3 rounded-lg text-xs font-bold uppercase tracking-wider transition-all duration-200 flex items-center justify-center gap-1.5 ${
                activeTab === 'quicksearch'
                  ? 'bg-[#ff003eeb] text-white shadow-2xs'
                  : 'text-[#475569] hover:text-[#C2002F]'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <span>Chassis / Model</span>
            </button>
          </div>
        </div>

        {/* Tab 1: 3-Step Vehicle Select */}
        {activeTab === 'dropdown' && (
          <form onSubmit={handleSearch} className="relative z-10 flex-1 flex flex-col justify-between space-y-3.5">
            <div className="space-y-3">
              {/* Make / Brand */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-[#0B1320] uppercase tracking-wide">
                    1. Select Make
                  </label>
                  <span className="text-[10px] text-[#475569] font-medium">Toyota, Honda, Nissan, Suzuki</span>
                </div>
                <div className="relative">
                  <select
                    value={selectedBrand}
                    onChange={(e) => setSelectedBrand(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-semibold bg-[#F4F7FB] hover:bg-white border border-[#DCE3EC] rounded-xl text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] focus:bg-white transition-all appearance-none cursor-pointer"
                  >
                    <option value="" disabled>Select Make</option>
                    {availableBrands.map((brand) => (
                      <option key={brand} value={brand} className="bg-white text-[#0B1320]">
                        {brand}
                      </option>
                    ))}
                  </select>
                  <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Model / Series */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-[#0B1320] uppercase tracking-wide">
                    2. Select Model
                  </label>
                  <span className="text-[10px] text-[#475569] font-medium">Vezel, Fit, Aqua, Wagon R...</span>
                </div>
                <div className="relative">
                  <select
                    value={selectedModel}
                    onChange={(e) => {
                      const newModel = e.target.value;
                      setSelectedModel(newModel);
                      if (selectedBrand && newModel) {
                        setSelectedVehicle({
                          brand: selectedBrand,
                          model: newModel,
                          engine: selectedEngine,
                          chassisCode: selectedEngine,
                        });
                      }
                    }}
                    disabled={!selectedBrand}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-semibold bg-[#F4F7FB] hover:bg-white border border-[#DCE3EC] rounded-xl text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] focus:bg-white transition-all appearance-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <option value="" disabled>Select Model</option>
                    {availableModels.map((model) => (
                      <option key={model} value={model} className="bg-white text-[#0B1320]">
                        {model}
                      </option>
                    ))}
                  </select>
                  <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Chassis / Year / Variant */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-[#0B1320] uppercase tracking-wide">
                    3. Select Chassis / Year
                  </label>
                  <span className="font-mono text-[10px] text-[#475569] font-medium">e.g. RU3, GP5, NHP10</span>
                </div>
                <div className="relative">
                  <select
                    value={selectedEngine}
                    onChange={(e) => {
                      const newEngine = e.target.value;
                      setSelectedEngine(newEngine);
                      if (selectedBrand && selectedModel) {
                        setSelectedVehicle({
                          brand: selectedBrand,
                          model: selectedModel,
                          engine: newEngine,
                          chassisCode: newEngine,
                        });
                      }
                    }}
                    disabled={!selectedModel}
                    className="w-full px-3.5 py-2.5 font-mono text-xs sm:text-sm font-medium bg-[#F4F7FB] hover:bg-white border border-[#DCE3EC] rounded-xl text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] focus:bg-white transition-all appearance-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <option value="" disabled>Select Chassis / Year</option>
                    {availableEngines.map((engine) => (
                      <option key={engine} value={engine} className="bg-white text-[#0B1320]">
                        {engine}
                      </option>
                    ))}
                  </select>
                  <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Quick Popular Makes */}
              <div className="pt-1">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  <span className="text-[10px] uppercase font-bold text-[#475569] whitespace-nowrap">Popular:</span>
                  {popularBrands.slice(0, 6).map((preset) => (
                    <button
                      key={preset.brand}
                      type="button"
                      onClick={() => setSelectedBrand(preset.brand)}
                      className={`px-2.5 py-0.5 text-[11px] font-bold rounded-lg border transition-all whitespace-nowrap ${
                        selectedBrand === preset.brand
                          ? 'bg-[#0B192C] border-[#0B192C] text-white shadow-2xs'
                          : 'bg-[#F4F7FB] border-[#DCE3EC] text-[#475569] hover:bg-[#FFF0F3] hover:text-[#C2002F]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Submit CTA */}
            <div className="pt-2">
              <button
                type="submit"
                className="w-full py-3 px-4 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] active:scale-[0.99] text-white font-heading font-bold text-xs sm:text-sm uppercase tracking-wider transition-all shadow-xs flex items-center justify-center gap-2 group"
              >
                <span>Find Compatible Parts</span>
                <svg className="w-4 h-4 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </button>
            </div>
          </form>
        )}

        {/* Tab 2: Direct Chassis / Model Keyword Search */}
        {activeTab === 'quicksearch' && (
          <div className="relative z-10 flex-1 flex flex-col justify-between space-y-3.5" ref={searchBoxRef}>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#334155] uppercase tracking-wide mb-1.5">
                  Search by Model, Chassis Code or Engine
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <svg className="w-4 h-4 text-[#ff003eeb]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    value={finderSearchText}
                    onChange={(e) => {
                      setFinderSearchText(e.target.value);
                      setShowSearchSuggestions(true);
                    }}
                    onFocus={() => setShowSearchSuggestions(true)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (liveSearchResults.length > 0) {
                          handleSelectSearchResult(liveSearchResults[0]);
                          setActiveTab('dropdown');
                        } else {
                          handleInstantDirectSearch(finderSearchText);
                        }
                      }
                    }}
                    placeholder="e.g. Premio NZT260, Vezel RU3, Wagon R, Fit GP5..."
                    className="w-full pl-10 pr-20 py-2.5 text-xs sm:text-sm bg-[#F4F7FB] border border-[#DCE3EC] hover:border-slate-300 focus:border-[#ff003eeb] focus:ring-2 focus:ring-[#FF003E]/20 focus:bg-white rounded-xl text-[#0B1320] placeholder:text-[#64748B] outline-none transition-all"
                  />
                  {finderSearchText && (
                    <button
                      type="button"
                      onClick={() => {
                        setFinderSearchText('');
                        setShowSearchSuggestions(false);
                      }}
                      className="absolute right-16 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0B1320] p-1 text-xs"
                    >
                      ✕
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleInstantDirectSearch(finderSearchText)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1.5 bg-[#ff003eeb] hover:bg-[#C2002F] text-white text-[11px] font-bold uppercase rounded-lg transition-all shadow-2xs"
                  >
                    Go
                  </button>
                </div>

                {/* Suggestions Dropdown */}
                {showSearchSuggestions && finderSearchText.trim().length > 0 && (
                  <div className="absolute left-0 right-0 mt-1.5 bg-white/95 backdrop-blur-xl border border-[#DCE3EC] rounded-xl shadow-glass overflow-hidden z-50 max-h-56 overflow-y-auto divide-y divide-slate-100">
                    {liveSearchResults.length > 0 ? (
                      liveSearchResults.map((item, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            handleSelectSearchResult(item);
                            setActiveTab('dropdown');
                          }}
                          className="w-full text-left px-3.5 py-2.5 hover:bg-[#FFF0F3] transition-colors flex items-center justify-between group"
                        >
                          <div>
                            <div className="text-xs font-bold text-[#0B1320] flex items-center gap-1.5">
                              <span className="px-1.5 py-0.5 rounded text-[9px] bg-[#FFF0F3] text-[#C2002F] border border-[#FF003E]/30 font-bold">
                                {item.brand}
                              </span>
                              <span>{item.model}</span>
                            </div>
                            <p className="text-[10px] text-[#475569] mt-0.5 truncate max-w-[240px] sm:max-w-xs font-medium">{item.engine}</p>
                          </div>
                          <span className="text-[10px] font-bold text-[#C2002F] opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pl-2">
                            Select &rarr;
                          </span>
                        </button>
                      ))
                    ) : (
                      <div className="p-3.5 text-center">
                        <p className="text-xs text-[#475569] font-medium">
                          No exact match for &ldquo;{finderSearchText}&rdquo;
                        </p>
                        <button
                          type="button"
                          onClick={() => handleInstantDirectSearch(finderSearchText)}
                          className="mt-1 inline-block text-[11px] font-bold text-[#C2002F] hover:underline"
                        >
                          Search all shop parts for &ldquo;{finderSearchText}&rdquo; &rarr;
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Quick suggestions tags */}
              <div>
                <span className="text-[10px] uppercase font-bold text-[#475569] mb-1.5 block">
                  Quick Examples:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {['Toyota Premio 260', 'Honda Vezel RU3', 'Suzuki Wagon R', 'Honda Fit GP5', 'Toyota Aqua'].map((example) => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => {
                        setFinderSearchText(example);
                        handleInstantDirectSearch(example);
                      }}
                      className="px-2.5 py-1 text-[11px] font-medium bg-[#F4F7FB] hover:bg-[#FFF0F3] text-[#334155] hover:text-[#C2002F] rounded-lg border border-[#DCE3EC] hover:border-[#FF003E]/50 transition-all"
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Direct Shop Search Button */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => handleInstantDirectSearch(finderSearchText || 'car parts')}
                className="w-full py-3 px-4 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] active:scale-[0.99] text-white font-heading font-bold text-xs sm:text-sm uppercase tracking-wider transition-all shadow-xs flex items-center justify-center gap-2"
              >
                <span>Search Parts Catalog</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </button>
            </div>
          </div>
        )}

        {/* Footer Assistance Prompt */}
        <div className="mt-4 pt-3 border-t border-[#E8EEF5] flex items-center justify-between gap-2">
          {selectedVehicle ? (
            <div className="flex items-center gap-1.5 text-[11px] text-[#334155] font-medium truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-[#5CAA2E] shrink-0" />
              <span className="truncate">
                Saved: <strong className="text-[#0B1320]">{selectedVehicle.brand} • {selectedVehicle.model.split('(')[0].trim()}</strong>
              </span>
              <button
                type="button"
                onClick={clearSelectedVehicle}
                className="text-[10px] text-slate-500 hover:text-[#C2002F] font-bold ml-1 hover:underline shrink-0"
                title="Clear saved vehicle"
              >
                Clear
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-[11px] text-[#475569] font-medium truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-[#5CAA2E] shrink-0" />
              <span className="truncate">
                {selectedBrand} {selectedModel ? `• ${selectedModel.split('(')[0].trim()}` : ''}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="text-[11px] font-bold uppercase tracking-wider text-[#C2002F] hover:text-[#0B1320] hover:underline transition-colors flex items-center gap-1 shrink-0 ml-auto"
          >
            <span>Can&rsquo;t find your car?</span>
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>

      {assistanceModal}
    </div>
  );
}
