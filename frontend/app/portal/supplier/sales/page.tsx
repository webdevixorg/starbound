'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { ShoppingCart, Receipt, Plus, Minus, Trash2, Search, PackageCheck } from 'lucide-react';
import axiosInstance from '@/services/AxiosInstance';
import { toast } from 'react-toastify';
import { formatCurrency } from '@/helpers/common';

export default function SupplierSalesPage() {
  const [inventory, setInventory] = useState<any[]>([]);
  const [cart, setCart] = useState<any[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [saleType, setSaleType] = useState<'retail' | 'wholesale'>('retail');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStockOnly, setFilterStockOnly] = useState(false);

  useEffect(() => {
    fetchInventory();
  }, []);

  const fetchInventory = async () => {
    try {
      const res = await axiosInstance.get('/supplier/inventory/');
      setInventory(res.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load supplier inventory');
    }
  };

  const filteredInventory = useMemo(() => {
    return inventory.filter(item => {
      const matchesSearch = 
        !searchQuery ||
        item.part_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.sku?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStock = !filterStockOnly || item.available_for_sale > 0;
      return matchesSearch && matchesStock;
    });
  }, [inventory, searchQuery, filterStockOnly]);

  const addToCart = (item: any) => {
    const existing = cart.find(i => i.sku === item.sku);
    if (existing) {
      if (existing.quantity >= item.available_for_sale) {
        toast.warning(`Maximum available stock reached for ${item.part_name}`);
        return;
      }
      setCart(prev => prev.map(i => i.sku === item.sku ? { ...i, quantity: i.quantity + 1 } : i));
    } else {
      toast.info(`Added ${item.part_name} to cart`);
      setCart(prev => [...prev, { ...item, quantity: 1 }]);
    }
  };

  const updateCartQuantity = (sku: string, qty: number, max: number) => {
    if (qty < 1) return removeFromCart(sku);
    if (qty > max) {
      toast.warning(`Cannot exceed available stock limit (${max})`);
      qty = max;
    }
    setCart(prev => prev.map(i => i.sku === sku ? { ...i, quantity: qty } : i));
  };

  const removeFromCart = (sku: string) => {
    setCart(prev => prev.filter(i => i.sku !== sku));
  };

  const getPrice = useCallback((item: any) => {
    return saleType === 'wholesale' && item.logivis_price 
      ? parseFloat(item.logivis_price) 
      : parseFloat(item.selling_price || 0);
  }, [saleType]);

  const cartTotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + (getPrice(item) * item.quantity), 0);
  }, [cart, getPrice]);

  const processSale = async () => {
    if (cart.length === 0) return;
    setIsProcessing(true);
    try {
      const payload = {
        sale_type: saleType,
        items: cart.map(i => ({ sku: i.sku, quantity: i.quantity }))
      };
      const res = await axiosInstance.post('/supplier/walkin-sale/', payload);
      setCart([]);
      fetchInventory();
      toast.success(`Sale Completed Successfully! Invoice Total: ${formatCurrency(parseFloat(res.data.total_amount || cartTotal))}`);
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.error || 'Error processing POS sale');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-140px)] min-h-[600px]">
      
      {/* Left: Product Catalog Terminal (Col 7/12) */}
      <div className="lg:col-span-7 bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden flex flex-col h-full">
        
        {/* Search & Header */}
        <div className="p-5 border-b border-slate-100 bg-slate-50/50 space-y-3">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
                <PackageCheck className="w-5 h-5 text-orange-600" />
                POS Product Terminal
              </h2>
              <p className="text-xs text-slate-500 font-medium">Select parts and items from your local stock</p>
            </div>
            <span className="px-3 py-1 bg-slate-200/60 text-slate-700 text-xs font-bold rounded-full">
              {filteredInventory.length} Available SKUs
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search inventory by part name or SKU..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 transition-all placeholder:text-slate-400"
              />
            </div>
            <button
              onClick={() => setFilterStockOnly(!filterStockOnly)}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all border shrink-0 ${
                filterStockOnly 
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 shadow-xs' 
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              In-Stock Only
            </button>
          </div>
        </div>

        {/* Product Cards Container */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5 auto-rows-max">
          {filteredInventory.map((item: any) => {
            const price = getPrice(item);
            const inCart = cart.find(i => i.sku === item.sku);

            return (
              <div 
                key={item.id} 
                className={`p-4 rounded-xl border transition-all duration-200 bg-white flex flex-col justify-between group ${
                  inCart 
                    ? 'border-orange-500/60 bg-orange-50/20 shadow-xs' 
                    : 'border-slate-200/90 hover:border-orange-300 hover:shadow-md'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                      {item.sku}
                    </span>
                    <span className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full ${
                      item.available_for_sale > 5
                        ? 'bg-emerald-100 text-emerald-700'
                        : item.available_for_sale > 0
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-rose-100 text-rose-700'
                    }`}>
                      {item.available_for_sale > 0 ? `${item.available_for_sale} in stock` : 'Out of stock'}
                    </span>
                  </div>

                  <h3 className="font-bold text-slate-900 mt-2 text-sm leading-snug line-clamp-2 group-hover:text-orange-600 transition-colors">
                    {item.part_name}
                  </h3>
                </div>

                <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">Price</span>
                    <span className="text-lg font-black text-slate-900">
                      {formatCurrency(price)}
                    </span>
                  </div>

                  <button 
                    onClick={() => addToCart(item)}
                    disabled={item.available_for_sale <= 0}
                    className={`px-3 py-2 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-all ${
                      inCart 
                        ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
                        : 'bg-slate-100 text-slate-700 hover:bg-orange-500 hover:text-white disabled:opacity-40 disabled:hover:bg-slate-100 disabled:hover:text-slate-700'
                    }`}
                  >
                    <ShoppingCart className="w-4 h-4" />
                    {inCart ? `(${inCart.quantity}) Added` : 'Add'}
                  </button>
                </div>
              </div>
            );
          })}

          {filteredInventory.length === 0 && (
            <div className="col-span-full text-center py-16 px-4 flex flex-col items-center justify-center">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                <Search className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-700">No matching products found</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">Try clearing search filters or add products in your Inventory manager.</p>
            </div>
          )}
        </div>
      </div>

      {/* Right: Checkout & Cart Terminal (Col 5/12) */}
      <div className="lg:col-span-5 bg-white rounded-2xl shadow-xs border border-slate-200/80 flex flex-col h-full overflow-hidden">
        
        {/* Cart Header with Pricing Mode Switcher */}
        <div className="p-5 border-b border-slate-100 bg-slate-50/50 space-y-3">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Receipt className="w-5 h-5 text-orange-600" />
              Current Bill
            </h2>
            <span className="text-xs font-bold text-slate-500 bg-white px-2.5 py-1 rounded-md border border-slate-200">
              {cart.reduce((sum, i) => sum + i.quantity, 0)} Items
            </span>
          </div>

          {/* Pricing Mode Toggle */}
          <div className="grid grid-cols-2 p-1 bg-slate-200/60 rounded-xl">
            <button 
              onClick={() => setSaleType('retail')}
              className={`py-2 px-3 text-xs font-extrabold rounded-lg transition-all flex items-center justify-center text-center ${
                saleType === 'retail' 
                  ? 'bg-white shadow-xs text-slate-900 font-black' 
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Retail Sale
            </button>
            <button 
              onClick={() => setSaleType('wholesale')}
              className={`py-2 px-3 text-xs font-extrabold rounded-lg transition-all flex items-center justify-center text-center ${
                saleType === 'wholesale' 
                  ? 'bg-gradient-to-r from-orange-500 to-amber-600 text-white shadow-sm font-black' 
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Wholesale
            </button>
          </div>
        </div>
        
        {/* Cart Item List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.map((cartItem) => {
            const price = getPrice(cartItem);
            return (
              <div 
                key={cartItem.sku} 
                className="p-3.5 border border-slate-200/80 bg-slate-50/40 rounded-xl flex flex-col gap-2 hover:border-slate-300 transition-colors"
              >
                <div className="flex justify-between items-start">
                  <div className="flex-1 pr-2">
                    <span className="font-bold text-slate-900 text-sm leading-tight block">{cartItem.part_name}</span>
                    <span className="text-[10px] font-mono text-slate-400 mt-0.5 block">SKU: {cartItem.sku}</span>
                  </div>
                  <button 
                    onClick={() => removeFromCart(cartItem.sku)} 
                    className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex justify-between items-center mt-1">
                  <div className="flex items-center bg-white border border-slate-200 rounded-lg p-0.5">
                    <button 
                      onClick={() => updateCartQuantity(cartItem.sku, cartItem.quantity - 1, cartItem.available_for_sale)}
                      className="p-1 text-slate-500 hover:text-orange-600 hover:bg-slate-100 rounded-md transition-colors"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-extrabold text-slate-900 w-8 text-center text-xs">{cartItem.quantity}</span>
                    <button 
                      onClick={() => updateCartQuantity(cartItem.sku, cartItem.quantity + 1, cartItem.available_for_sale)}
                      className="p-1 text-slate-500 hover:text-orange-600 hover:bg-slate-100 rounded-md transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span className="font-black text-slate-900 text-sm">
                    {formatCurrency(price * cartItem.quantity)}
                  </span>
                </div>
              </div>
            );
          })}

          {cart.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-3 py-16">
              <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center text-slate-300">
                <ShoppingCart className="w-7 h-7" />
              </div>
              <p className="text-sm font-semibold text-slate-500">POS Cart is empty</p>
              <p className="text-xs text-slate-400 text-center max-w-xs">Click "Add" on any product from the catalog to build your sale.</p>
            </div>
          )}
        </div>

        {/* Bill Summary & Complete Action */}
        <div className="p-5 border-t border-slate-200/80 bg-white space-y-4">
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-slate-500 font-semibold">
              <span>Sale Mode</span>
              <span className="capitalize text-slate-700 font-bold">{saleType}</span>
            </div>
            <div className="flex justify-between text-xs text-slate-500 font-semibold">
              <span>Items Total</span>
              <span className="text-slate-700 font-bold">{cart.reduce((sum, i) => sum + i.quantity, 0)} Pcs</span>
            </div>
            <div className="flex justify-between items-end pt-2 border-t border-slate-100">
              <span className="text-slate-700 font-bold text-sm">Total Due</span>
              <span className="text-3xl font-black text-slate-900 tracking-tight">
                {formatCurrency(cartTotal)}
              </span>
            </div>
          </div>

          <button 
            onClick={processSale}
            disabled={cart.length === 0 || isProcessing}
            className="w-full bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 disabled:from-slate-200 disabled:to-slate-300 disabled:text-slate-400 text-white py-3.5 rounded-xl font-black flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20 transition-all text-base active:scale-[0.99]"
          >
            {isProcessing ? (
              <span className="animate-pulse">Processing {saleType === 'wholesale' ? 'Wholesale' : 'Retail'} Sale...</span>
            ) : (
              <>
                <Receipt className="w-5 h-5" />
                Complete {saleType === 'wholesale' ? 'Wholesale' : 'Retail'} Sale
              </>
            )}
          </button>
        </div>

      </div>
    </div>
  );
}

