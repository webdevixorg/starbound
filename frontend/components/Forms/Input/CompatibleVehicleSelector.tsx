import React, { useState, useEffect } from 'react';
import { Entity } from '@/services/apiEntities';
import {
  fetchBrands,
  fetchModelsByBrand,
  fetchVariantsByModel,
  searchEntities,
} from '@/services/apiEntities';

interface CompatibleVehicleSelectorProps {
  selectedVehicles: Entity[];
  onChange: (vehicles: Entity[]) => void;
  className?: string;
}

export default function CompatibleVehicleSelector({
  selectedVehicles,
  onChange,
  className = '',
}: CompatibleVehicleSelectorProps) {
  const [brands, setBrands] = useState<Entity[]>([]);
  const [models, setModels] = useState<Entity[]>([]);
  const [variants, setVariants] = useState<Entity[]>([]);

  const [selectedBrand, setSelectedBrand] = useState<Entity | null>(null);
  const [selectedModel, setSelectedModel] = useState<Entity | null>(null);

  useEffect(() => {
    fetchBrands({ no_page: true }).then(setBrands).catch(console.error);
  }, []);

  const handleBrandChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const brandId = parseInt(e.target.value);
    const brand = brands.find((b) => b.id === brandId) || null;
    setSelectedBrand(brand);
    setSelectedModel(null);
    setVariants([]);

    if (brand) {
      const brandModels = await fetchModelsByBrand(brand.slug);
      setModels(brandModels);
    } else {
      setModels([]);
    }
  };

  const handleModelChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const modelId = parseInt(e.target.value);
    const model = models.find((m) => m.id === modelId) || null;
    setSelectedModel(model);

    if (model) {
      const modelVariants = await fetchVariantsByModel(model.slug);
      setVariants(modelVariants);
    } else {
      setVariants([]);
    }
  };

  const handleVariantChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const variantId = parseInt(e.target.value);
    const variant = variants.find((v) => v.id === variantId);
    
    // Check if variant already added
    if (variant && !selectedVehicles.some(v => v.id === variant.id)) {
      const variantWithParents = {
        ...variant,
        parent_name: variant.parent_name || selectedModel?.name,
        grandparent_name: variant.grandparent_name || selectedBrand?.name,
      };
      onChange([...selectedVehicles, variantWithParents]);
    }
    // reset selection
    e.target.value = '';
  };

  const removeVehicle = (id: number) => {
    onChange(selectedVehicles.filter(v => v.id !== id));
  };

  return (
    <div className={`compatible-vehicle-selector ${className}`}>
      <label className="block text-sm font-medium text-gray-700 mb-2">
        Compatible Vehicles
      </label>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
        <select 
          className="px-3 py-2 border border-gray-300 rounded-md bg-white"
          value={selectedBrand?.id || ''}
          onChange={handleBrandChange}
        >
          <option value="">-- Select Brand --</option>
          {brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        
        <select 
          className="px-3 py-2 border border-gray-300 rounded-md bg-white"
          value={selectedModel?.id || ''}
          onChange={handleModelChange}
          disabled={!selectedBrand}
        >
          <option value="">-- Select Model --</option>
          {models.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>

        <select 
          className="px-3 py-2 border border-gray-300 rounded-md bg-white"
          onChange={handleVariantChange}
          disabled={!selectedModel || variants.length === 0}
          defaultValue=""
        >
          <option value="">-- Add Variant --</option>
          {variants.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
      </div>
      
      {variants.length === 0 && selectedModel && (
        <div className="text-sm text-yellow-600 mb-4">
          No variants found for this model. You can add the model itself instead.
          <button 
            type="button" 
            className="ml-2 text-blue-600 hover:underline"
            onClick={() => {
              if (selectedModel && !selectedVehicles.some(v => v.id === selectedModel.id)) {
                const modelWithParents = {
                  ...selectedModel,
                  parent_name: selectedModel.parent_name || selectedBrand?.name,
                };
                onChange([...selectedVehicles, modelWithParents]);
              }
            }}
          >
            Add {selectedModel.name}
          </button>
        </div>
      )}

      {selectedVehicles.length > 0 && (
        (() => {
          const groupedByMake = selectedVehicles.reduce((acc, vehicle) => {
            const make = vehicle.grandparent_name || 'Unknown Make';
            const model = vehicle.parent_name || 'Unknown Model';
            
            if (!acc[make]) {
              acc[make] = {};
            }
            if (!acc[make][model]) {
              acc[make][model] = [];
            }
            acc[make][model].push(vehicle);
            return acc;
          }, {} as Record<string, Record<string, typeof selectedVehicles>>);

          return (
            <div className="mt-4 overflow-hidden border border-gray-200 rounded-lg shadow-sm">
              <table className="min-w-full text-sm text-left">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold text-gray-700 w-1/4">Make</th>
                    <th className="px-4 py-3 font-semibold text-gray-700 w-1/4">Model</th>
                    <th className="px-4 py-3 font-semibold text-gray-700 w-2/4">Variants</th>
                  </tr>
                </thead>
                <tbody className="bg-white">
                  {Object.entries(groupedByMake).map(([make, modelsObj], makeIdx) => {
                    const models = Object.entries(modelsObj);
                    return models.map(([model, variants], modelIdx) => (
                      <tr key={`${makeIdx}-${modelIdx}`} className="hover:bg-slate-50 transition-colors border-b border-gray-100 last:border-b-0">
                        {modelIdx === 0 && (
                          <td className="px-4 py-3 align-top whitespace-nowrap bg-white border-r border-gray-100" rowSpan={models.length}>
                            <span className="font-bold text-gray-900">{make}</span>
                          </td>
                        )}
                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          <span className="font-medium text-gray-700">{model}</span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-2">
                            {variants.map((v) => (
                              <span key={v.id} className="inline-flex items-center px-2 py-1 rounded bg-blue-50 text-blue-800 border border-blue-200">
                                <span className="text-[11px] font-bold mr-1">{v.name}</span>
                                <button 
                                  type="button" 
                                  className="ml-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                  onClick={() => removeVehicle(v.id)}
                                  title="Remove"
                                >
                                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                                  </svg>
                                </button>
                              </span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ));
                  })}
                </tbody>
              </table>
            </div>
          );
        })()
      )}
    </div>
  );
}
