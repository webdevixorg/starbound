'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  ScanLine,
  PackageCheck,
  Search,
  AlertCircle,
  ArrowLeft,
  Truck,
  CheckCircle2,
} from 'lucide-react';
import Link from 'next/link';
import axiosInstance from '@/services/AxiosInstance';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

interface ScannedRecord {
  id: string;
  rawId: string | number;
  type: 'dispatch' | 'order' | 'product';
  title: string;
  destination: string;
  items: number;
  status: string;
  priority?: string;
  contents: string[];
}

export default function PackageScanPage() {
  const [scanInput, setScanInput] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [scannedPackage, setScannedPackage] = useState<ScannedRecord | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!scannedPackage) {
      inputRef.current?.focus();
    }
  }, [scannedPackage]);

  const handleScanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = scanInput.trim();
    if (!query) return;

    setIsScanning(true);
    try {
      const normalized = query.toUpperCase();
      const [queueRes, ordersRes, productsRes] = await Promise.all([
        axiosInstance.get('/staff/dispatch/queue/').catch(() => ({ data: [] })),
        axiosInstance.get('/product-orders/', { params: { page_size: 100 } }).catch(() => ({ data: [] })),
        axiosInstance.get('/products/f/', { params: { search: query } }).catch(() => ({ data: [] })),
      ]);

      const queueList = Array.isArray(queueRes.data) ? queueRes.data : queueRes.data?.results || [];
      const matchedDispatch = queueList.find(
        (r: any) =>
          String(r.id).toUpperCase().startsWith(normalized.replace(/^REQ-/, '')) ||
          String(r.oem_or_sku || '').toUpperCase() === normalized
      );

      if (matchedDispatch) {
        setScannedPackage({
          id: String(matchedDispatch.id).slice(0, 8).toUpperCase(),
          rawId: matchedDispatch.id,
          type: 'dispatch',
          title: matchedDispatch.part_name || 'Service Center Request',
          destination: matchedDispatch.service_center_name || 'Service Center',
          items: Number(matchedDispatch.quantity || 1),
          status: matchedDispatch.status || 'pending',
          priority: matchedDispatch.urgency || 'standard',
          contents: [
            `${matchedDispatch.part_name || 'Part'} (x${matchedDispatch.quantity || 1})`,
            ...(matchedDispatch.oem_or_sku ? [`OEM/SKU: ${matchedDispatch.oem_or_sku}`] : []),
          ],
        });
        toast.success('Dispatch request found!');
        setScanInput('');
        return;
      }

      const ordersList = Array.isArray(ordersRes.data) ? ordersRes.data : ordersRes.data?.results || [];
      const numericId = normalized.replace(/^(ORDER-|ORD-|#)/, '');
      const matchedOrder = ordersList.find((o: any) => String(o.id) === numericId);

      if (matchedOrder) {
        const orderItems = Array.isArray(matchedOrder.items) ? matchedOrder.items : [];
        setScannedPackage({
          id: `ORD-${matchedOrder.id}`,
          rawId: matchedOrder.id,
          type: 'order',
          title: `Customer Order #${matchedOrder.id}`,
          destination:
            [matchedOrder.billing_info?.firstName, matchedOrder.billing_info?.lastName]
              .filter(Boolean)
              .join(' ') || 'Customer',
          items: orderItems.reduce((sum: number, i: any) => sum + (Number(i.quantity) || 1), 0) || 1,
          status: matchedOrder.fulfillment_status || matchedOrder.status || 'processing',
          contents: orderItems.map(
            (i: any) => `${i.title || i.product_title || 'Item'} (x${i.quantity || 1})`
          ),
        });
        toast.success('Customer order found!');
        setScanInput('');
        return;
      }

      const productsList = Array.isArray(productsRes.data)
        ? productsRes.data
        : productsRes.data?.results || [];
      const matchedProduct = productsList.find(
        (p: any) =>
          String(p.sku || '').toUpperCase() === normalized ||
          String(p.part_number || '').toUpperCase() === normalized
      ) || productsList[0];

      if (matchedProduct) {
        setScannedPackage({
          id: matchedProduct.sku || `SKU-${matchedProduct.id}`,
          rawId: matchedProduct.id,
          type: 'product',
          title: matchedProduct.title,
          destination: 'Central Warehouse Stock',
          items: Number(matchedProduct.stock_quantity ?? 0),
          status: Number(matchedProduct.stock_quantity ?? 0) > 0 ? 'in_stock' : 'out_of_stock',
          contents: [
            matchedProduct.title,
            ...(matchedProduct.part_number ? [`Part #: ${matchedProduct.part_number}`] : []),
          ],
        });
        toast.success('Product SKU located in catalog!');
        setScanInput('');
        return;
      }

      toast.error('No matching dispatch request, order ID, or SKU found.');
      setScanInput('');
    } catch (err) {
      console.error('Scan lookup error:', err);
      toast.error('Failed to query warehouse records.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleAction = async () => {
    if (!scannedPackage) return;
    try {
      setIsUpdating(true);
      if (scannedPackage.type === 'dispatch') {
        const nextStatus =
          scannedPackage.status === 'pending'
            ? 'sourced'
            : scannedPackage.status === 'sourced' || scannedPackage.status === 'assigned_to_staff'
              ? 'in_transit'
              : 'delivered';
        await axiosInstance.patch(`/staff/dispatch/${scannedPackage.rawId}/ops-update-status/`, {
          status: nextStatus,
        });
        toast.success(`Dispatch ${scannedPackage.id} updated to ${nextStatus.replace('_', ' ')}!`);
      } else if (scannedPackage.type === 'order') {
        await axiosInstance.patch(`/product-orders/${scannedPackage.rawId}/`, {
          fulfillment_status: 'shipped',
        });
        toast.success(`Order ${scannedPackage.id} marked as shipped!`);
      } else {
        toast.info(`Verified stock for ${scannedPackage.id} (${scannedPackage.items} on hand).`);
      }
      setScannedPackage(null);
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.detail || 'Failed to update package status.');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-6 pb-20 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <Link
          href="/portal/staff/warehouse"
          className="flex items-center gap-2 text-slate-500 hover:text-slate-900 font-bold transition-colors bg-white px-4 py-2 rounded-xl border border-slate-200/80 shadow-xs"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </Link>
      </div>

      <div className="bg-slate-900 rounded-3xl p-8 lg:p-12 text-white shadow-xl relative overflow-hidden flex flex-col items-center justify-center min-h-[300px]">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500 rounded-full blur-3xl opacity-20 -mr-20 -mt-20 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-sky-500 rounded-full blur-3xl opacity-20 -ml-20 -mb-20 pointer-events-none" />

        <div className="relative z-10 w-full max-w-md mx-auto text-center space-y-6">
          <div className="w-20 h-20 bg-slate-800/80 border border-slate-700 rounded-3xl mx-auto flex items-center justify-center shadow-inner">
            <ScanLine className={`w-10 h-10 ${isScanning ? 'text-emerald-400 animate-pulse' : 'text-emerald-500'}`} />
          </div>

          <div>
            <h1 className="text-2xl font-black tracking-tight mb-2">Package &amp; SKU Scanner</h1>
            <p className="text-slate-400 text-sm">
              Scan a barcode or enter a Dispatch ID, Order #, or Product SKU
            </p>
          </div>

          <form onSubmit={handleScanSubmit} className="relative group">
            <Search className="w-5 h-5 absolute left-4 top-3.5 text-slate-400 group-focus-within:text-emerald-400 transition-colors" />
            <input
              ref={inputRef}
              type="text"
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              disabled={isScanning || !!scannedPackage}
              placeholder="Enter Order #, Dispatch ID, or SKU"
              className="w-full pl-12 pr-4 py-3 bg-slate-800/50 border-2 border-slate-700 rounded-2xl text-lg font-mono text-center text-white focus:outline-none focus:border-emerald-500 transition-colors disabled:opacity-50 uppercase placeholder:normal-case placeholder:text-slate-500 placeholder:text-sm"
              autoComplete="off"
            />
            {isScanning && (
              <div className="absolute right-4 top-3.5 w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
            )}
          </form>
        </div>
      </div>

      {scannedPackage && (
        <div className="bg-white rounded-3xl shadow-xl border border-slate-200/80 overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 bg-slate-50 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-100 text-indigo-700">
                  {scannedPackage.type === 'dispatch'
                    ? 'Service Center Dispatch'
                    : scannedPackage.type === 'order'
                      ? 'Customer Order'
                      : 'Catalog SKU'}
                </span>
                {scannedPackage.priority === 'urgent' && (
                  <span className="bg-rose-100 text-rose-700 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> Urgent
                  </span>
                )}
              </div>
              <h2 className="text-3xl font-black text-slate-900 font-mono">{scannedPackage.id}</h2>
            </div>
            <div className="text-left md:text-right">
              <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">Destination / Location</p>
              <p className="text-lg font-bold text-slate-900">{scannedPackage.destination}</p>
            </div>
          </div>

          <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4 border-b border-slate-100 pb-2 flex items-center gap-2">
                <PackageCheck className="w-4 h-4 text-slate-400" /> Contents &amp; Details
              </h3>
              <ul className="space-y-3">
                {scannedPackage.contents.map((item, idx) => (
                  <li key={idx} className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200">
                      <span className="text-[10px] font-bold text-slate-500">{idx + 1}</span>
                    </div>
                    <span className="text-sm font-bold text-slate-700">{item}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between items-center text-sm">
                <span className="font-bold text-slate-500">Quantity / Stock:</span>
                <span className="font-black text-slate-900">{scannedPackage.items}</span>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4 border-b border-slate-100 pb-2">
                Action
              </h3>

              <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-5 space-y-4">
                <p className="text-sm font-medium text-indigo-900">
                  Current status: <strong className="uppercase">{scannedPackage.status.replace(/_/g, ' ')}</strong>
                </p>
                <button
                  onClick={handleAction}
                  disabled={isUpdating}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold py-3.5 rounded-xl transition-all shadow-lg shadow-indigo-500/25 flex justify-center items-center gap-2"
                >
                  {scannedPackage.type === 'product' ? (
                    <>
                      <CheckCircle2 className="w-5 h-5" /> Confirm Stock Verification
                    </>
                  ) : (
                    <>
                      <Truck className="w-5 h-5" /> {isUpdating ? 'Updating...' : 'Advance Fulfillment Status'}
                    </>
                  )}
                </button>
              </div>

              <button
                onClick={() => setScannedPackage(null)}
                className="w-full bg-white hover:bg-slate-50 text-slate-600 font-bold py-3.5 rounded-xl transition-all border border-slate-200"
              >
                Cancel &amp; Scan Another
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
