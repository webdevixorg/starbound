'use client';

import React, { useState } from 'react';
import { 
  Boxes, 
  Package, 
  ArrowRightLeft, 
  AlertTriangle,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Truck
} from 'lucide-react';
import Link from 'next/link';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

export default function WarehouseDashboardPage() {
  const [activeTab, setActiveTab] = useState<'inventory' | 'inbound' | 'outbound'>('inventory');

  // Mocked Data
  const inventoryItems = [
    { id: 'INV-101', sku: 'SPK-NGK-SILZKR7B11', name: 'NGK Laser Iridium Spark Plug', qty: 145, min_qty: 50, location: 'Aisle 4, Bin 12' },
    { id: 'INV-102', sku: 'OIL-MOB-5W30-4L', name: 'Mobil 1 Advanced Full Synthetic 5W-30', qty: 28, min_qty: 30, location: 'Aisle 1, Rack A' },
    { id: 'INV-103', sku: 'BRK-BOS-BP1105', name: 'Bosch QuietCast Premium Disc Brake Rotor', qty: 12, min_qty: 20, location: 'Aisle 6, Bin 3' },
    { id: 'INV-104', sku: 'FLT-FRM-PH7317', name: 'FRAM Extra Guard Oil Filter', qty: 89, min_qty: 40, location: 'Aisle 2, Bin 8' },
  ];

  const inboundShipments = [
    { id: 'B2B-8832', supplier: 'AutoParts Wholesale Inc.', status: 'in_transit', eta: '2 Hours', items: 150 },
    { id: 'B2B-8835', supplier: 'Global OEM Suppliers', status: 'pending', eta: 'Tomorrow', items: 45 },
  ];

  const outboundRequests = [
    { id: 'REQ-4491', destination: 'Downtown Service Center', status: 'ready_for_dispatch', priority: 'urgent', items: 4 },
    { id: 'REQ-4492', destination: 'Northside Auto Clinic', status: 'picking', priority: 'normal', items: 12 },
  ];

  return (
    <div className="space-y-6 pb-12">
      <ToastContainer position="top-right" autoClose={3000} hideProgressBar theme="colored" />

      {/* Header Banner */}
      <div className="bg-slate-900 rounded-3xl p-6 lg:p-8 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500 rounded-full blur-3xl opacity-20 -mr-20 -mt-20"></div>
        
        <div className="flex items-center gap-5 relative z-10">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/25 shrink-0">
            <Boxes className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl lg:text-3xl font-black tracking-tight">Central Warehouse</h1>
            <p className="text-slate-400 text-sm mt-1">
              Manage inventory levels, track inbound supplier deliveries, and fulfill service center requests.
            </p>
          </div>
        </div>

        <div className="flex gap-3 w-full md:w-auto relative z-10">
          <Link href="/portal/staff/warehouse/scan" className="flex-1 md:flex-none px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-xs transition-colors flex items-center justify-center gap-2 border border-slate-700">
            <Package className="w-4 h-4" />
            Scan Package
          </Link>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-0.5">Low Stock Alerts</p>
            <p className="text-2xl font-black text-slate-900">2 Items</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-500 flex items-center justify-center shrink-0">
            <Truck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-0.5">Inbound Deliveries</p>
            <p className="text-2xl font-black text-slate-900">2 Pending</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-500 flex items-center justify-center shrink-0">
            <ArrowRightLeft className="w-6 h-6" />
          </div>
          <div>
            <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-0.5">Fulfillment Queue</p>
            <p className="text-2xl font-black text-slate-900">14 Orders</p>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="bg-white rounded-3xl shadow-xs border border-slate-200/80 overflow-hidden">
        {/* Tabs */}
        <div className="flex border-b border-slate-100 bg-slate-50/50 p-2 gap-2 overflow-x-auto">
          <button
            onClick={() => setActiveTab('inventory')}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
              activeTab === 'inventory' 
                ? 'bg-white text-slate-900 shadow-sm border border-slate-200/60' 
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            Inventory Master
          </button>
          <button
            onClick={() => setActiveTab('inbound')}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'inbound' 
                ? 'bg-white text-slate-900 shadow-sm border border-slate-200/60' 
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            Inbound Shipments
            <span className="bg-sky-100 text-sky-700 px-1.5 py-0.5 rounded text-[10px]">2</span>
          </button>
          <button
            onClick={() => setActiveTab('outbound')}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'outbound' 
                ? 'bg-white text-slate-900 shadow-sm border border-slate-200/60' 
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            Outbound Requests
            <span className="bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded text-[10px]">2</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6">
          
          {/* Inventory Tab */}
          {activeTab === 'inventory' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row justify-between gap-4">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input 
                    type="text" 
                    placeholder="Search by SKU or Name..." 
                    className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <button className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold rounded-xl flex items-center gap-2 transition-colors">
                  <Filter className="w-4 h-4" /> Filter
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm whitespace-nowrap">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px] font-bold">
                    <tr>
                      <th className="p-4">SKU / Item</th>
                      <th className="p-4">Location</th>
                      <th className="p-4 text-right">Quantity</th>
                      <th className="p-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {inventoryItems.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="p-4">
                          <div className="font-bold text-slate-900">{item.name}</div>
                          <div className="text-slate-500 font-mono text-xs">{item.sku}</div>
                        </td>
                        <td className="p-4 font-medium text-slate-600">{item.location}</td>
                        <td className="p-4 text-right">
                          <span className="font-black text-slate-900">{item.qty}</span>
                          <span className="text-slate-400 text-xs ml-1">/ {item.min_qty} min</span>
                        </td>
                        <td className="p-4 text-right">
                          {item.qty <= item.min_qty ? (
                            <span className="bg-amber-100 text-amber-700 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider">
                              Low Stock
                            </span>
                          ) : (
                            <span className="bg-emerald-100 text-emerald-700 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider">
                              In Stock
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Inbound Tab */}
          {activeTab === 'inbound' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {inboundShipments.map(shipment => (
                <div key={shipment.id} className="border border-slate-200 rounded-2xl p-5 shadow-xs hover:border-sky-300 transition-colors bg-white">
                  <div className="flex justify-between items-start mb-4">
                    <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                      {shipment.id}
                    </span>
                    <span className="bg-sky-100 text-sky-700 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                      <Truck className="w-3 h-3" /> {shipment.status.replace('_', ' ')}
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-900 text-lg mb-1">{shipment.supplier}</h3>
                  <div className="flex items-center gap-4 text-sm font-medium text-slate-600">
                    <span className="flex items-center gap-1"><Package className="w-4 h-4 text-slate-400" /> {shipment.items} Items</span>
                    <span className="flex items-center gap-1"><Clock className="w-4 h-4 text-slate-400" /> ETA: {shipment.eta}</span>
                  </div>
                  <div className="mt-5 pt-4 border-t border-slate-100 flex gap-2">
                    <button className="flex-1 bg-slate-900 hover:bg-slate-800 text-white py-2 rounded-xl text-xs font-bold transition-colors">
                      Receive Items
                    </button>
                    <button className="px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2 rounded-xl text-xs font-bold transition-colors">
                      View Manifest
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Outbound Tab */}
          {activeTab === 'outbound' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {outboundRequests.map(req => (
                <div key={req.id} className="border border-slate-200 rounded-2xl p-5 shadow-xs hover:border-emerald-300 transition-colors bg-white">
                  <div className="flex justify-between items-start mb-4">
                    <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                      {req.id}
                    </span>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1 ${
                      req.priority === 'urgent' ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {req.priority === 'urgent' && <AlertTriangle className="w-3 h-3" />} 
                      {req.priority}
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-900 text-lg mb-1">{req.destination}</h3>
                  <div className="flex items-center gap-4 text-sm font-medium text-slate-600 mb-2">
                    <span className="flex items-center gap-1"><Package className="w-4 h-4 text-slate-400" /> {req.items} Items Required</span>
                  </div>
                  <p className="text-xs text-emerald-600 font-bold mb-4 bg-emerald-50 inline-block px-2 py-1 rounded">
                    Status: {req.status.replace(/_/g, ' ')}
                  </p>
                  
                  <div className="mt-2 pt-4 border-t border-slate-100 flex gap-2">
                    <button className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white py-2 rounded-xl text-xs font-bold transition-colors shadow-sm shadow-emerald-500/20">
                      Process Request
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
