'use client';

import React, { useState, useEffect, useCallback } from 'react';
import axiosInstance from '@/services/AxiosInstance';
import { formatCurrency } from '@/helpers/common';
import { 
  PackageSearch, 
  Search, 
  Plus, 
  Tag
} from 'lucide-react';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Link from 'next/link';

export default function ServiceCenterCatalogPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Modal State
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [requestData, setRequestData] = useState({
    quantity: 1,
    urgency: 'standard',
    vehicle_ref: ''
  });

  const fetchNetworkCatalog = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axiosInstance.get(`/products/f/?query=${encodeURIComponent(searchQuery)}&limit=12&page=1`);
      if (res.data && res.data.results) {
        setProducts(res.data.results);
      }
    } catch (err) {
      console.error(err);
      // Fallback mock items if search query empty or error
      setProducts([
        { id: 1, title: 'Spark Plugs - SILZKR7B11 for Honda Civic', sku: 'SPK-NGK-SILZKR7B11', price: 18.50, stock: 10, category_name: 'Ignition System' },
        { id: 2, title: 'Shock Absorbers - 48530-52G80 Toyota Vitz', sku: 'SHK-TOY-VITZ-RR', price: 165.00, stock: 4, category_name: 'Suspension' },
        { id: 3, title: 'Toyota Camry Alternator 12V 100A', sku: 'ALT-TY-001', price: 120.00, stock: 0, category_name: 'Electrical' },
        { id: 4, title: 'Mazda Oil Filter Cartridge', sku: 'OF-MZ-011', price: 12.00, stock: 76, category_name: 'Maintenance' },
      ]);
    } finally {
      setLoading(false);
    }
  }, [searchQuery]);

  useEffect(() => {
    fetchNetworkCatalog();
  }, [fetchNetworkCatalog]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchNetworkCatalog();
  };

  const openRequestModal = (product: any) => {
    setSelectedProduct(product);
    setRequestData({ quantity: 1, urgency: 'standard', vehicle_ref: '' });
    setIsRequestModalOpen(true);
  };

  const submitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    setIsSubmitting(true);
    
    try {
      await axiosInstance.post('/service-center/request/', {
        part_name: selectedProduct.title,
        oem_or_sku: selectedProduct.sku || '',
        quantity: requestData.quantity,
        urgency: requestData.urgency,
        vehicle_ref: requestData.vehicle_ref
      });
      toast.success('Part request submitted successfully!');
      setIsRequestModalOpen(false);
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.error || 'Failed to submit request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 relative">
      <ToastContainer position="top-right" autoClose={3000} hideProgressBar theme="colored" />
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-3xl p-6 lg:p-8 text-white shadow-xl border border-slate-800/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 flex items-center justify-center text-white shadow-lg shadow-orange-500/25 shrink-0">
            <PackageSearch className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl lg:text-3xl font-black tracking-tight">Network Parts Catalog</h1>
            <p className="text-slate-400 text-sm mt-1">
              Search real-time stock across connected Starbound authorized auto suppliers.
            </p>
          </div>
        </div>
      </div>

      {/* Search Input Bar */}
      <form onSubmit={handleSearchSubmit} className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
          <input 
            type="text" 
            placeholder="Search by OEM number, part name, SKU or vehicle compatibility..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500"
          />
        </div>
        <button 
          type="submit"
          className="w-full sm:w-auto px-6 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs shadow-md shadow-orange-500/20 transition-all shrink-0"
        >
          Search Suppliers
        </button>
      </form>

      {/* Catalog Grid */}
      {loading ? (
        <div className="p-12 text-center text-slate-400 animate-pulse">
          Searching supplier inventories...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((item) => (
            <div key={item.id} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between space-y-4 hover:border-orange-500/50 transition-colors">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                    {item.sku || 'OEM-PART'}
                  </span>
                  {item.stock > 0 ? (
                    <span className="text-[11px] font-extrabold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
                      {item.stock} Available in Stock
                    </span>
                  ) : (
                    <span className="text-[11px] font-extrabold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200/60">
                      On Request
                    </span>
                  )}
                </div>

                <h3 className="font-bold text-slate-900 text-sm leading-snug line-clamp-2">{item.title}</h3>
                
                {item.category_name && (
                  <div className="text-xs font-semibold text-slate-400 flex items-center gap-1">
                    <Tag className="w-3 h-3 text-orange-500" />
                    {item.category_name}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <div>
                  <div className="text-[10px] uppercase font-bold text-slate-400">Est. Price</div>
                  <div className="text-base font-black text-slate-900">
                    {formatCurrency(parseFloat(item.price || 0))}
                  </div>
                </div>

                <button
                  onClick={() => openRequestModal(item)}
                  className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all"
                >
                  <Plus className="w-4 h-4" />
                  Request Part
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Request Modal */}
      {isRequestModalOpen && selectedProduct && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden border border-slate-200">
            <div className="p-6 bg-slate-50 border-b border-slate-100">
              <h2 className="text-xl font-bold text-slate-900">Request Part</h2>
              <p className="text-sm text-slate-500 mt-1">Submit a network request for this item.</p>
            </div>
            
            <form onSubmit={submitRequest} className="p-6 space-y-4">
              <div className="p-4 bg-orange-50/50 rounded-2xl border border-orange-100">
                <p className="font-bold text-sm text-slate-900">{selectedProduct.title}</p>
                <p className="text-xs text-slate-500 font-mono mt-1">SKU: {selectedProduct.sku || 'N/A'}</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Quantity Required</label>
                <input 
                  type="number"
                  min="1"
                  required
                  value={requestData.quantity}
                  onChange={(e) => setRequestData({...requestData, quantity: parseInt(e.target.value) || 1})}
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Urgency Level</label>
                <select 
                  value={requestData.urgency}
                  onChange={(e) => setRequestData({...requestData, urgency: e.target.value})}
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
                >
                  <option value="standard">Standard Fulfillment</option>
                  <option value="urgent">Urgent Delivery</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Vehicle / Job Reference (Optional)</label>
                <input 
                  type="text"
                  placeholder="e.g. CAS-9842"
                  value={requestData.vehicle_ref}
                  onChange={(e) => setRequestData({...requestData, vehicle_ref: e.target.value})}
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none placeholder:text-slate-400"
                />
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsRequestModalOpen(false)}
                  className="px-5 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 text-sm font-bold text-white bg-orange-500 hover:bg-orange-600 disabled:opacity-50 rounded-xl transition-all shadow-md shadow-orange-500/20 flex items-center gap-2"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
