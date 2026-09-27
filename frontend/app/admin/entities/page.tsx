'use client';

import React, { useEffect, useState } from 'react';
import {
  fetchBrandsPaginated,
  fetchModelsByBrand,
  fetchVariantsByModel,
  createEntity,
  updateEntity,
  deleteEntity,
  Entity,
} from '@/services/apiEntities';
import LoadingSpinner from '@/components/Common/Loading';

const EntitiesPage: React.FC = () => {
  const [brands, setBrands] = useState<Entity[]>([]);
  const [models, setModels] = useState<Entity[]>([]);
  const [variants, setVariants] = useState<Entity[]>([]);

  const [selectedBrand, setSelectedBrand] = useState<Entity | null>(null);
  const [selectedModel, setSelectedModel] = useState<Entity | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pagination states for Makers
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [showPopularOnly, setShowPopularOnly] = useState(false);

  // Modal & Form states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<Entity | null>(null);
  const [formData, setFormData] = useState<{ name: string; slug: string; type: 'brand' | 'model' | 'variant' | 'other'; is_popular: boolean }>({ name: '', slug: '', type: 'brand', is_popular: false });

  // Load brands on mount, page change, or toggle change
  useEffect(() => {
    loadBrands(currentPage);
    
    // Clear selection if toggle changes to avoid stale data states
    if (showPopularOnly !== undefined) {
      setSelectedBrand(null);
      setSelectedModel(null);
      setModels([]);
      setVariants([]);
    }
  }, [currentPage, showPopularOnly]);

  const loadBrands = async (page: number = 1) => {
    setLoading(true);
    try {
      const data = await fetchBrandsPaginated({ page, is_popular: showPopularOnly ? 'true' : undefined });
      setBrands(data.results || []);
      setTotalPages(Math.ceil(data.count / 10) || 1); // Assuming page size 10 from DRF
      
      // If the selected brand is no longer in the list, clear it
      if (selectedBrand && !data.results.find(b => b.id === selectedBrand.id)) {
        setSelectedBrand(null);
        setSelectedModel(null);
        setModels([]);
        setVariants([]);
      }
    } catch (err) {
      setError('Failed to load makers');
    } finally {
      setLoading(false);
    }
  };

  const handleBrandSelect = async (brand: Entity) => {
    setSelectedBrand(brand);
    setSelectedModel(null);
    setVariants([]);
    setLoading(true);
    try {
      const data = await fetchModelsByBrand(brand.slug, showPopularOnly ? { is_popular: 'true' } : {});
      setModels(data || []);
    } catch (err) {
      setError('Failed to load models');
    } finally {
      setLoading(false);
    }
  };

  const handleModelSelect = async (model: Entity) => {
    setSelectedModel(model);
    setLoading(true);
    try {
      const data = await fetchVariantsByModel(model.slug, showPopularOnly ? { is_popular: 'true' } : {});
      setVariants(data || []);
    } catch (err) {
      setError('Failed to load variants');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      let parentId: number | undefined = undefined;
      if (formData.type === 'model' && selectedBrand) {
        parentId = selectedBrand.id;
      } else if (formData.type === 'variant' && selectedModel) {
        parentId = selectedModel.id;
      }

      if (editItem) {
        await updateEntity(editItem.id, { ...formData, parent: parentId });
      } else {
        await createEntity({ ...formData, parent: parentId });
      }

      setIsModalOpen(false);
      
      // Reload the current level
      if (formData.type === 'brand') {
        await loadBrands(currentPage);
      } else if (formData.type === 'model' && selectedBrand) {
        await handleBrandSelect(selectedBrand);
      } else if (formData.type === 'variant' && selectedModel) {
        await handleModelSelect(selectedModel);
      }
    } catch (err) {
      setError('Failed to save entity');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number, type: string) => {
    if (!window.confirm('Are you sure you want to delete this entity?')) return;
    setLoading(true);
    try {
      await deleteEntity(id);
      if (type === 'brand') await loadBrands(currentPage);
      else if (type === 'model' && selectedBrand) await handleBrandSelect(selectedBrand);
      else if (type === 'variant' && selectedModel) await handleModelSelect(selectedModel);
    } catch (err) {
      setError('Failed to delete entity');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (item: Entity) => {
    setEditItem(item);
    setFormData({ name: item.name, slug: item.slug, type: item.type as 'brand' | 'model' | 'variant' | 'other', is_popular: item.is_popular || false });
    setIsModalOpen(true);
  };

  const handleAddNew = (type: 'brand' | 'model' | 'variant') => {
    setEditItem(null);
    setFormData({ name: '', slug: '', type, is_popular: false });
    setIsModalOpen(true);
  };

  return (
    <div className="p-8 max-w-7xl mx-auto relative">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-800 tracking-wide">Vehicle Entities Management</h1>
        <div className="flex items-center gap-3 bg-white px-5 py-3 rounded-xl shadow-sm border border-gray-100">
          <input
            type="checkbox"
            id="global_popular_filter"
            checked={showPopularOnly}
            onChange={(e) => {
              setCurrentPage(1); // Reset page on toggle
              setShowPopularOnly(e.target.checked);
            }}
            className="w-5 h-5 text-[#e05c0b] border-gray-300 rounded focus:ring-[#e05c0b] cursor-pointer"
          />
          <label htmlFor="global_popular_filter" className="text-sm font-semibold text-gray-700 cursor-pointer">
            Show Popular Entities Only
          </label>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl mb-6 shadow-sm border border-red-100 flex justify-between">
          {error}
          <button onClick={() => setError(null)}>×</button>
        </div>
      )}

      {/* 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        
        {/* Left Column: Makers Section */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex flex-col h-full min-h-[600px]">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold text-gray-800">Makers</h2>
            <button 
              onClick={() => handleAddNew('brand')}
              className="text-sm bg-gray-900 text-white px-4 py-2 rounded-lg hover:bg-[#e05c0b] transition-colors shadow-sm"
            >
              + Add Maker
            </button>
          </div>
          
          <div className="overflow-x-auto rounded-xl border border-gray-200 flex-grow max-h-[500px] custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead className="bg-gray-50 sticky top-0 z-10 border-b border-gray-200">
                <tr>
                  <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Maker Name</th>
                  <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {brands.map(brand => (
                  <tr 
                    key={brand.id} 
                    onClick={() => handleBrandSelect(brand)}
                    className={`cursor-pointer transition-colors ${selectedBrand?.id === brand.id ? 'bg-[#e05c0b]/5 border-l-4 border-l-[#e05c0b]' : 'hover:bg-gray-50 border-l-4 border-l-transparent'}`}
                  >
                    <td className="py-3 px-4 text-sm font-medium text-gray-800 flex items-center gap-2">{brand.name} {brand.is_popular && <span title="Popular Maker">⭐</span>}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex justify-end gap-4">
                        <button onClick={(e) => { e.stopPropagation(); handleEdit(brand); }} className="text-gray-400 hover:text-blue-500 transition-colors text-sm font-medium">✎ Edit</button>
                        <button onClick={(e) => { e.stopPropagation(); handleDelete(brand.id, 'brand'); }} className="text-gray-400 hover:text-red-500 transition-colors text-sm font-medium">× Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          {/* Pagination Controls */}
          <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
            <button 
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1 || loading}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg disabled:opacity-50 hover:bg-gray-200 transition-colors text-sm font-medium"
            >
              Previous
            </button>
            <span className="text-sm text-gray-600 font-medium">Page {currentPage} of {totalPages}</span>
            <button 
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages || loading || totalPages === 0}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg disabled:opacity-50 hover:bg-gray-200 transition-colors text-sm font-medium"
            >
              Next
            </button>
          </div>
          
          {brands.length === 0 && !loading && <p className="text-gray-400 text-sm italic mt-4 text-center">No makers found.</p>}
        </div>

        {/* Right Column: Models & Variants Sections */}
        <div className="space-y-8 flex flex-col h-full">
          
          {/* Models Section */}
          <div className={`bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex flex-col transition-opacity ${selectedBrand ? 'opacity-100' : 'opacity-50 pointer-events-none'}`}>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-800">Models {selectedBrand ? <span>for <span className="text-[#e05c0b]">{selectedBrand.name}</span></span> : ''}</h2>
              <button 
                onClick={() => handleAddNew('model')}
                disabled={!selectedBrand}
                className="text-sm bg-gray-900 text-white px-4 py-2 rounded-lg hover:bg-[#e05c0b] transition-colors shadow-sm disabled:opacity-50"
              >
                + Add Model
              </button>
            </div>
            
            <div className="overflow-x-auto max-h-64 custom-scrollbar rounded-xl border border-gray-200">
              <table className="w-full text-left border-collapse">
                <thead className="bg-gray-50 sticky top-0 z-10 border-b border-gray-200">
                  <tr>
                    <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Model Name</th>
                    <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {selectedBrand ? models.map(model => (
                    <tr 
                      key={model.id} 
                      onClick={() => handleModelSelect(model)}
                      className={`cursor-pointer transition-colors ${selectedModel?.id === model.id ? 'bg-[#e05c0b]/5 border-l-4 border-l-[#e05c0b]' : 'hover:bg-gray-50 border-l-4 border-l-transparent'}`}
                    >
                      <td className="py-3 px-4 text-sm font-medium text-gray-800 flex items-center gap-2">{model.name} {model.is_popular && <span title="Popular Model">⭐</span>}</td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex justify-end gap-4">
                          <button onClick={(e) => { e.stopPropagation(); handleEdit(model); }} className="text-gray-400 hover:text-blue-500 transition-colors text-sm font-medium">✎ Edit</button>
                          <button onClick={(e) => { e.stopPropagation(); handleDelete(model.id, 'model'); }} className="text-gray-400 hover:text-red-500 transition-colors text-sm font-medium">× Delete</button>
                        </div>
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={2} className="py-8 text-center text-gray-400 text-sm italic">Select a maker to view models.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {selectedBrand && models.length === 0 && !loading && <p className="text-gray-400 text-sm italic mt-4 text-center">No models found for this maker.</p>}
          </div>

          {/* Variants Section */}
          <div className={`bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex flex-col transition-opacity ${selectedModel ? 'opacity-100' : 'opacity-50 pointer-events-none'}`}>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-800">Variants {selectedModel ? <span>for <span className="text-[#e05c0b]">{selectedModel.name}</span></span> : ''}</h2>
              <button 
                onClick={() => handleAddNew('variant')}
                disabled={!selectedModel}
                className="text-sm bg-gray-900 text-white px-4 py-2 rounded-lg hover:bg-[#e05c0b] transition-colors shadow-sm disabled:opacity-50"
              >
                + Add Variant
              </button>
            </div>
            
            <div className="overflow-x-auto max-h-64 custom-scrollbar rounded-xl border border-gray-200">
              <table className="w-full text-left border-collapse">
                <thead className="bg-gray-50 sticky top-0 z-10 border-b border-gray-200">
                  <tr>
                    <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Variant / Engine Name</th>
                    <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {selectedModel ? variants.map(variant => (
                    <tr key={variant.id} className="hover:bg-gray-50 transition-colors border-l-4 border-l-transparent">
                      <td className="py-3 px-4 text-sm font-medium text-gray-800 flex items-center gap-2">{variant.name} {variant.is_popular && <span title="Popular Variant">⭐</span>}</td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex justify-end gap-4">
                          <button onClick={() => handleEdit(variant)} className="text-gray-400 hover:text-blue-500 transition-colors text-sm font-medium">✎ Edit</button>
                          <button onClick={() => handleDelete(variant.id, 'variant')} className="text-gray-400 hover:text-red-500 transition-colors text-sm font-medium">× Delete</button>
                        </div>
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={2} className="py-8 text-center text-gray-400 text-sm italic">Select a model to view variants.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {selectedModel && variants.length === 0 && !loading && <p className="text-gray-400 text-sm italic mt-4 text-center">No variants found for this model.</p>}
          </div>

        </div>
      </div>

      {/* Modal Form Overlay */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-8 shadow-xl w-full max-w-md m-4 transform transition-all relative">
            <button 
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-800 text-xl font-bold"
            >
              ×
            </button>
            
            <h2 className="text-xl font-bold text-gray-800 mb-6 pb-4 border-b border-gray-100">
              {editItem ? `Edit ${formData.type === 'brand' ? 'Maker' : formData.type}` : `Add New ${formData.type === 'brand' ? 'Maker' : (formData.type || 'Entity')}`}
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Entity Type</label>
                <select 
                  value={formData.type}
                  onChange={e => setFormData({ ...formData, type: e.target.value as 'brand' | 'model' | 'variant' | 'other' })}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-[#e05c0b] focus:ring-1 focus:ring-[#e05c0b] outline-none transition-all appearance-none bg-gray-50 text-gray-800 font-medium"
                  disabled={!!editItem}
                >
                  <option value="brand">Maker</option>
                  <option value="model">Model</option>
                  <option value="variant">Variant / Engine</option>
                </select>
                {(formData.type === 'model' && !selectedBrand) || (formData.type === 'variant' && !selectedModel) ? (
                  <p className="text-xs text-red-500 mt-2">Please select a parent entity in the tables first.</p>
                ) : null}
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Name</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  placeholder={`Enter ${formData.type === 'brand' ? 'Maker' : formData.type} name...`}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-[#e05c0b] focus:ring-1 focus:ring-[#e05c0b] outline-none transition-all bg-gray-50"
                />
              </div>
              
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Slug (Optional)</label>
                <input
                  type="text"
                  value={formData.slug}
                  onChange={e => setFormData({ ...formData, slug: e.target.value })}
                  placeholder="Auto-generated if left blank"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-[#e05c0b] focus:ring-1 focus:ring-[#e05c0b] outline-none transition-all bg-gray-50"
                />
              </div>
              
              <div className="flex items-center mt-4">
                <input
                  type="checkbox"
                  id="is_popular"
                  checked={formData.is_popular}
                  onChange={e => setFormData({ ...formData, is_popular: e.target.checked })}
                  className="w-5 h-5 text-[#e05c0b] border-gray-300 rounded focus:ring-[#e05c0b]"
                />
                <label htmlFor="is_popular" className="ml-3 block text-sm font-semibold text-gray-700">
                  Mark as Popular (appears on homepage/highlights)
                </label>
              </div>

              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-3.5 bg-gray-100 hover:bg-gray-200 text-gray-800 font-semibold rounded-xl transition-colors shadow-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || (formData.type === 'model' && !selectedBrand) || (formData.type === 'variant' && !selectedModel)}
                  className="flex-1 py-3.5 bg-gray-900 hover:bg-[#e05c0b] text-white font-semibold rounded-xl transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading ? <LoadingSpinner /> : (editItem ? 'Save Changes' : 'Create Entity')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default EntitiesPage;
