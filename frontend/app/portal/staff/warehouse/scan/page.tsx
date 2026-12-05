'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  ScanLine, 
  PackageCheck, 
  Search, 
  AlertCircle,
  ArrowLeft,
  Truck,
  CheckCircle2
} from 'lucide-react';
import Link from 'next/link';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

export default function PackageScanPage() {
  const [scanInput, setScanInput] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scannedPackage, setScannedPackage] = useState<any>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep focus on input for physical barcode scanners
  useEffect(() => {
    if (!scannedPackage) {
      inputRef.current?.focus();
    }
  }, [scannedPackage]);

  const handleScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanInput.trim()) return;

    setIsScanning(true);
    
    // Simulate API lookup
    setTimeout(() => {
      setIsScanning(false);
      
      if (scanInput.toUpperCase().startsWith('REQ-')) {
        setScannedPackage({
          id: scanInput.toUpperCase(),
          type: 'outbound',
          destination: 'Downtown Service Center',
          items: 4,
          status: 'picking',
          priority: 'urgent',
          contents: ['Oil Filter (x2)', 'Brake Pads (Front)', 'Spark Plugs (x4)']
        });
        toast.success('Outbound request found!');
      } else if (scanInput.toUpperCase().startsWith('B2B-')) {
        setScannedPackage({
          id: scanInput.toUpperCase(),
          type: 'inbound',
          supplier: 'AutoParts Wholesale Inc.',
          items: 150,
          status: 'in_transit',
          expected_contents: ['Bulk Oil 5W-30 (100L)', 'Assorted Filters (50x)']
        });
        toast.success('Inbound shipment found!');
      } else {
        toast.error('Invalid barcode or package not found.');
      }
      setScanInput('');
    }, 600);
  };

  const handleAction = () => {
    toast.success(`Package ${scannedPackage.id} processed successfully!`);
    setScannedPackage(null);
  };

  return (
    <div className="space-y-6 pb-20 max-w-4xl mx-auto">
      <ToastContainer position="top-right" autoClose={3000} hideProgressBar theme="colored" />
      
      {/* Header */}
      <div className="flex items-center justify-between">
        <Link 
          href="/portal/staff/warehouse" 
          className="flex items-center gap-2 text-slate-500 hover:text-slate-900 font-bold transition-colors bg-white px-4 py-2 rounded-xl border border-slate-200/80 shadow-xs"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </Link>
      </div>

      <div className="bg-slate-900 rounded-3xl p-8 lg:p-12 text-white shadow-xl relative overflow-hidden flex flex-col items-center justify-center min-h-[300px]">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500 rounded-full blur-3xl opacity-20 -mr-20 -mt-20 pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-sky-500 rounded-full blur-3xl opacity-20 -ml-20 -mb-20 pointer-events-none"></div>
        
        <div className="relative z-10 w-full max-w-md mx-auto text-center space-y-6">
          <div className="w-20 h-20 bg-slate-800/80 border border-slate-700 rounded-3xl mx-auto flex items-center justify-center shadow-inner">
            <ScanLine className={`w-10 h-10 ${isScanning ? 'text-emerald-400 animate-pulse' : 'text-emerald-500'}`} />
          </div>
          
          <div>
            <h1 className="text-2xl font-black tracking-tight mb-2">Package Scanner</h1>
            <p className="text-slate-400 text-sm">Scan barcode or manually enter tracking ID</p>
          </div>

          <form onSubmit={handleScanSubmit} className="relative group">
            <Search className="w-5 h-5 absolute left-4 top-3.5 text-slate-400 group-focus-within:text-emerald-400 transition-colors" />
            <input
              ref={inputRef}
              type="text"
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              disabled={isScanning || !!scannedPackage}
              placeholder="e.g. REQ-4491 or B2B-8832"
              className="w-full pl-12 pr-4 py-3 bg-slate-800/50 border-2 border-slate-700 rounded-2xl text-lg font-mono text-center text-white focus:outline-none focus:border-emerald-500 transition-colors disabled:opacity-50 uppercase placeholder:normal-case placeholder:text-slate-500 placeholder:text-sm"
              autoComplete="off"
            />
            {isScanning && (
              <div className="absolute right-4 top-3.5 w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
            )}
          </form>
        </div>
      </div>

      {scannedPackage && (
        <div className="bg-white rounded-3xl shadow-xl border border-slate-200/80 overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 bg-slate-50 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                  scannedPackage.type === 'outbound' ? 'bg-indigo-100 text-indigo-700' : 'bg-sky-100 text-sky-700'
                }`}>
                  {scannedPackage.type === 'outbound' ? 'Outbound Request' : 'Inbound Shipment'}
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
              <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">
                {scannedPackage.type === 'outbound' ? 'Destination' : 'Supplier'}
              </p>
              <p className="text-lg font-bold text-slate-900">
                {scannedPackage.type === 'outbound' ? scannedPackage.destination : scannedPackage.supplier}
              </p>
            </div>
          </div>

          <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4 border-b border-slate-100 pb-2 flex items-center gap-2">
                <PackageCheck className="w-4 h-4 text-slate-400" /> Package Contents
              </h3>
              <ul className="space-y-3">
                {(scannedPackage.contents || scannedPackage.expected_contents).map((item: string, idx: number) => (
                  <li key={idx} className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200">
                      <span className="text-[10px] font-bold text-slate-500">{idx + 1}</span>
                    </div>
                    <span className="text-sm font-bold text-slate-700">{item}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between items-center text-sm">
                <span className="font-bold text-slate-500">Total Items:</span>
                <span className="font-black text-slate-900">{scannedPackage.items}</span>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4 border-b border-slate-100 pb-2">
                Required Action
              </h3>
              
              {scannedPackage.type === 'outbound' ? (
                <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-5 space-y-4">
                  <p className="text-sm font-medium text-indigo-900">
                    Verify the contents match the request. Once verified, mark as ready for dispatch to assign a delivery agent.
                  </p>
                  <button 
                    onClick={handleAction}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 rounded-xl transition-all shadow-lg shadow-indigo-500/25 flex justify-center items-center gap-2"
                  >
                    <CheckCircle2 className="w-5 h-5" /> Mark Ready for Dispatch
                  </button>
                </div>
              ) : (
                <div className="bg-sky-50 border border-sky-100 rounded-2xl p-5 space-y-4">
                  <p className="text-sm font-medium text-sky-900">
                    Verify received items against the manifest. Once verified, receive items into inventory.
                  </p>
                  <button 
                    onClick={handleAction}
                    className="w-full bg-sky-600 hover:bg-sky-700 text-white font-bold py-3.5 rounded-xl transition-all shadow-lg shadow-sky-500/25 flex justify-center items-center gap-2"
                  >
                    <Truck className="w-5 h-5" /> Receive Into Inventory
                  </button>
                </div>
              )}
              
              <button 
                onClick={() => setScannedPackage(null)}
                className="w-full bg-white hover:bg-slate-50 text-slate-600 font-bold py-3.5 rounded-xl transition-all border border-slate-200"
              >
                Cancel & Scan Another
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
