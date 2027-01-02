'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Package, X, Trash2, Search, Plus, Boxes, CheckCircle2, Edit3, Save, Layers } from 'lucide-react';
import axiosInstance from '@/services/AxiosInstance';
import { toast } from 'react-toastify';
import { formatCurrency } from '@/helpers/common';

export default function SupplierInventoryPage() {
  const [inventory, setInventory] = useState<any[]>([]);
  const [searchFilter, setSearchFilter] = useState('');
  
  // Add Inventory Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [addQuantities, setAddQuantities] = useState<Record<string, number>>({});
  
  // Inventory Management State
  const [editingInventoryId, setEditingInventoryId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ quantity_on_hand: 0, selling_price: 0 });

  // Bulk Upload State
  const [isBulkUploading, setIsBulkUploading] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchInventory();
  }, []);

  const fetchInventory = async () => {
    try {
      const res = await axiosInstance.get('/supplier/inventory/');
      setInventory(res.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load inventory');
    }
  };

  const filteredInventory = useMemo(() => {
    if (!searchFilter) return inventory;
    const q = searchFilter.toLowerCase();
    return inventory.filter(i => 
      i.part_name?.toLowerCase().includes(q) || 
      i.sku?.toLowerCase().includes(q)
    );
  }, [inventory, searchFilter]);

  // Metric stats
  const stats = useMemo(() => {
    const totalItems = inventory.length;
    const totalPhysical = inventory.reduce((sum, i) => sum + (parseInt(i.quantity_on_hand) || 0), 0);
    const totalReserved = inventory.reduce((sum, i) => sum + (parseInt(i.quantity_reserved) || 0), 0);
    const totalAvailable = inventory.reduce((sum, i) => sum + (parseInt(i.available_for_sale) || 0), 0);
    return { totalItems, totalPhysical, totalReserved, totalAvailable };
  }, [inventory]);

  const searchProducts = async () => {
    if (!searchQuery) return;
    setIsSearching(true);
    try {
      const res = await axiosInstance.get(`/products/f/?query=${encodeURIComponent(searchQuery)}&limit=10&page=1`);
      setSearchResults(res.data.results || []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to search product catalog');
    } finally {
      setIsSearching(false);
    }
  };

  const addProductToInventory = async (product: any) => {
    try {
      const qty = addQuantities[product.id] || 1;
      await axiosInstance.post('/supplier/inventory/', {
        product_id: product.id,
        cost_price: 0,
        selling_price: product.price || 0,
        quantity_on_hand: qty
      });
      toast.success(`${product.title} added to stock!`);
      fetchInventory();
      setIsAddModalOpen(false);
      setSearchQuery('');
      setSearchResults([]);
      setAddQuantities({});
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to add product to inventory');
    }
  };

  const handleUpdateInventory = async (id: string) => {
    try {
      await axiosInstance.patch(`/supplier/inventory/${id}/`, editForm);
      toast.success('Stock record updated successfully');
      setEditingInventoryId(null);
      fetchInventory();
    } catch (err) {
      console.error(err);
      toast.error('Failed to update inventory record');
    }
  };

  const handleDeleteInventory = async (id: string) => {
    if (!confirm('Are you sure you want to remove this item from your active inventory?')) return;
    try {
      await axiosInstance.delete(`/supplier/inventory/${id}/`);
      toast.success('Item removed from inventory');
      fetchInventory();
    } catch (err) {
      console.error(err);
      toast.error('Failed to remove item');
    }
  };

  const handleBulkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsBulkUploading(true);
    try {
      const text = await file.text();
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      if (lines.length < 2) {
        toast.error('CSV must contain a header row and at least one product row (product_id,quantity_on_hand,selling_price).');
        return;
      }

      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
      const productIdIdx = headers.findIndex((h) => h === 'product_id' || h === 'id');
      const skuIdx = headers.findIndex((h) => h === 'sku');
      const qtyIdx = headers.findIndex((h) => h === 'quantity_on_hand' || h === 'quantity' || h === 'qty');
      const priceIdx = headers.findIndex((h) => h === 'selling_price' || h === 'price');

      if ((productIdIdx === -1 && skuIdx === -1) || qtyIdx === -1) {
        toast.error('CSV headers must include product_id (or sku) and quantity_on_hand.');
        return;
      }

      let imported = 0;
      let failed = 0;

      for (const row of lines.slice(1)) {
        const cols = row.split(',').map((c) => c.trim());
        const qty = parseInt(cols[qtyIdx] || '0', 10);
        const price = priceIdx !== -1 ? parseFloat(cols[priceIdx] || '0') : 0;
        let productId = productIdIdx !== -1 ? parseInt(cols[productIdIdx] || '', 10) : NaN;

        try {
          if (Number.isNaN(productId) && skuIdx !== -1 && cols[skuIdx]) {
            const lookup = await axiosInstance.get('/products/f/', { params: { search: cols[skuIdx] } });
            const matches = Array.isArray(lookup.data) ? lookup.data : lookup.data?.results || [];
            const exact = matches.find((p: any) => String(p.sku || '').toLowerCase() === cols[skuIdx].toLowerCase()) || matches[0];
            if (exact?.id) productId = exact.id;
          }

          if (Number.isNaN(productId) || qty <= 0) {
            failed += 1;
            continue;
          }

          await axiosInstance.post('/supplier/inventory/', {
            product: productId,
            selling_price: Number.isNaN(price) ? 0 : price,
            quantity_on_hand: qty,
          });
          imported += 1;
        } catch {
          failed += 1;
        }
      }

      if (imported > 0) {
        toast.success(`Imported ${imported} item(s) from ${file.name}${failed ? ` (${failed} skipped)` : ''}.`);
        fetchInventory();
      } else {
        toast.error(`No rows were imported from ${file.name}. Verify product_id/sku and quantities.`);
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to read or upload CSV file.');
    } finally {
      setIsBulkUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Metrics Header Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-orange-50 text-orange-600 border border-orange-200/60 flex items-center justify-center shrink-0">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Total SKUs</span>
            <span className="text-2xl font-black text-slate-900 mt-0.5 block">{stats.totalItems}</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/60 flex items-center justify-center shrink-0">
            <Boxes className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Physical Stock</span>
            <span className="text-2xl font-black text-slate-900 mt-0.5 block">{stats.totalPhysical} Pcs</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 border border-amber-200/60 flex items-center justify-center shrink-0">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Reserved (B2B)</span>
            <span className="text-2xl font-black text-amber-600 mt-0.5 block">{stats.totalReserved} Pcs</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/60 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Available Sale</span>
            <span className="text-2xl font-black text-emerald-600 mt-0.5 block">{stats.totalAvailable} Pcs</span>
          </div>
        </div>
      </div>

      {/* Main Inventory Card */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden">
        
        {/* Table Toolbar */}
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-50/50">
          <div>
            <h2 className="text-lg font-black text-slate-900 tracking-tight">Active Stock Inventory</h2>
            <p className="text-xs text-slate-500 font-medium">Manage quantities, prices, and stock allocation</p>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Filter by part or SKU..."
                value={searchFilter}
                onChange={e => setSearchFilter(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
              />
            </div>

            <input 
              type="file" 
              accept=".csv,.xlsx" 
              className="hidden" 
              ref={fileInputRef}
              onChange={handleBulkUpload}
            />
            <button 
              onClick={() => fileInputRef.current?.click()}
              disabled={isBulkUploading}
              className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all shrink-0 disabled:opacity-50"
            >
              {isBulkUploading ? (
                <span className="w-4 h-4 border-2 border-slate-400 border-t-transparent rounded-full animate-spin"></span>
              ) : (
                <Layers className="w-4 h-4" />
              )}
              Bulk Import
            </button>

            <button 
              onClick={() => setIsAddModalOpen(true)}
              className="bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all shadow-md shadow-orange-500/20 shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add Product to Stock
            </button>
          </div>
        </div>
        
        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 text-slate-400 text-[11px] font-extrabold uppercase tracking-wider border-b border-slate-100">
                <th className="py-3.5 px-5">SKU Code</th>
                <th className="py-3.5 px-5">Part Name</th>
                <th className="py-3.5 px-5">Physical Stock</th>
                <th className="py-3.5 px-5">Reserved (B2B)</th>
                <th className="py-3.5 px-5">Available for Sale</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredInventory.map((item: any) => (
                <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-4 px-5">
                    <span className="font-mono font-bold text-slate-700 text-xs bg-slate-100 px-2 py-1 rounded-md">
                      {item.sku}
                    </span>
                  </td>
                  <td className="py-4 px-5 font-semibold text-slate-900">{item.part_name}</td>
                  <td className="py-4 px-5 text-slate-700 font-bold">
                    {editingInventoryId === item.id ? (
                      <input 
                        type="number" 
                        className="border border-slate-300 rounded-lg px-2.5 py-1 w-24 text-xs font-bold focus:outline-none focus:border-orange-500"
                        value={editForm.quantity_on_hand}
                        onChange={e => setEditForm({...editForm, quantity_on_hand: parseInt(e.target.value) || 0})}
                      />
                    ) : (
                      item.quantity_on_hand
                    )}
                  </td>
                  <td className="py-4 px-5">
                    <span className="inline-flex items-center gap-1 font-extrabold text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full text-xs">
                      {item.quantity_reserved} Pcs
                    </span>
                  </td>
                  <td className="py-4 px-5">
                    <span className={`inline-flex items-center gap-1 font-extrabold px-2.5 py-1 rounded-full text-xs ${
                      item.available_for_sale > 0 
                        ? 'text-emerald-700 bg-emerald-50' 
                        : 'text-rose-700 bg-rose-50'
                    }`}>
                      {item.available_for_sale} Pcs
                    </span>
                  </td>
                  <td className="py-4 px-5 text-right">
                    {editingInventoryId === item.id ? (
                      <div className="flex items-center justify-end gap-2">
                        <button 
                          onClick={() => handleUpdateInventory(item.id)} 
                          className="bg-emerald-500 hover:bg-emerald-600 text-white px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1 shadow-xs"
                        >
                          <Save className="w-3.5 h-3.5" /> Save
                        </button>
                        <button 
                          onClick={() => setEditingInventoryId(null)} 
                          className="text-slate-500 hover:text-slate-700 px-2.5 py-1 text-xs font-bold"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-end gap-2">
                        <button 
                          onClick={() => {
                            setEditingInventoryId(item.id);
                            setEditForm({ quantity_on_hand: item.quantity_on_hand, selling_price: item.selling_price });
                          }} 
                          className="p-1.5 text-slate-400 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors"
                          title="Edit Stock"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleDeleteInventory(item.id)} 
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Remove Item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}

              {filteredInventory.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-400">
                    <Package className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="font-semibold text-slate-600">No inventory items found</p>
                    <p className="text-xs text-slate-400 mt-1">Use the "Add Product to Stock" button to search and add items.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD INVENTORY MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh] border border-slate-200">
            
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <div>
                <h2 className="text-lg font-black text-slate-900 tracking-tight">Add Product to Inventory</h2>
                <p className="text-xs text-slate-500 font-medium">Search the Logivis Automotive catalog to add products</p>
              </div>
              <button 
                onClick={() => setIsAddModalOpen(false)} 
                className="text-slate-400 hover:text-slate-600 p-2 rounded-xl hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-5 flex gap-3 border-b border-slate-100">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search catalog products by title or keywords..."
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && searchProducts()}
                />
              </div>
              <button 
                onClick={searchProducts}
                disabled={isSearching}
                className="bg-slate-900 hover:bg-slate-800 text-white px-5 rounded-xl text-xs font-bold disabled:opacity-50 transition-colors"
              >
                {isSearching ? 'Searching...' : 'Search Catalog'}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 bg-slate-50/30">
              {isSearching ? (
                <div className="text-center py-12 text-slate-400 font-semibold animate-pulse">Searching product catalog...</div>
              ) : searchResults.length > 0 ? (
                <div className="space-y-3">
                  {searchResults.map(product => (
                    <div key={product.id} className="bg-white border border-slate-200/90 rounded-xl p-4 flex justify-between items-center hover:border-orange-300 transition-colors shadow-2xs">
                      <div>
                        <p className="font-bold text-slate-900 text-sm">{product.title}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] font-mono bg-slate-100 px-2 py-0.5 rounded text-slate-500 font-bold">SKU: {product.sku || 'N/A'}</span>
                          <span className="text-xs text-slate-500 font-semibold">MSRP: {formatCurrency(parseFloat(product.price || 0))}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <input 
                          type="number"
                          placeholder="Qty"
                          className="border border-slate-200 rounded-lg w-20 px-3 py-2 text-xs font-bold focus:outline-none focus:border-orange-500 text-center"
                          value={addQuantities[product.id] || 1}
                          onChange={e => setAddQuantities({...addQuantities, [product.id]: Math.max(1, parseInt(e.target.value) || 1)})}
                          min="1"
                        />
                        <button 
                          onClick={() => addProductToInventory(product)}
                          className="bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white px-4 py-2 rounded-lg font-extrabold text-xs shadow-xs transition-all"
                        >
                          Add to Stock
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12 text-slate-400">
                  <Package className="w-12 h-12 mx-auto text-slate-300 mb-3" />
                  <p className="font-bold text-slate-600">Search Product Catalog</p>
                  <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">Type keywords or part names above to add existing items to your supplier inventory.</p>
                </div>
              )}
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

