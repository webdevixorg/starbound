'use client';

import React, { useState, useEffect } from 'react';
import { PackageCheck, Truck, Clock, MapPin, Building2 } from 'lucide-react';
import { type DeliveryRun, fetchDispatchQueue } from '@/services/apiAgentDispatch';

function formatTimestamp(isoDate: string): string {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return '—';
  return new Date(ts).toLocaleString('en-LK', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function StaffHistoryPage() {
  const [history, setHistory] = useState<DeliveryRun[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadHistory = async () => {
      setLoading(true);
      try {
        const runs = await fetchDispatchQueue();
        setHistory(runs.filter((run) => run.status === 'delivered'));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    loadHistory();
  }, []);

  return (
    <div className="space-y-6 pb-10">
      <div className="flex items-center gap-3">
        <div className="p-3 bg-orange-100 rounded-xl">
          <PackageCheck className="w-6 h-6 text-[#C2002F]" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Delivery History</h2>
          <p className="text-gray-500 text-sm">
            Past successful deliveries completed ({history.length} total).
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="p-6 animate-pulse space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-12 bg-gray-50 rounded-xl"></div>
            ))}
          </div>
        ) : history.length === 0 ? (
          <div className="text-center py-12">
            <PackageCheck className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 font-medium">No completed deliveries found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  <th className="px-6 py-4">Delivery ID</th>
                  <th className="px-6 py-4">Part Details</th>
                  <th className="px-6 py-4">Route</th>
                  <th className="px-6 py-4">Qty</th>
                  <th className="px-6 py-4">Requested On</th>
                  <th className="px-6 py-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {history.map((run) => (
                  <tr key={run.id} className="hover:bg-orange-50/30 transition-colors">
                    <td className="px-6 py-4 text-sm font-medium text-gray-900 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center shrink-0">
                          <Truck className="w-4 h-4 text-[#C2002F]" />
                        </div>
                        <span className="font-mono">#{run.id.substring(0, 8).toUpperCase()}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-700">
                      <p className="font-semibold text-gray-900">{run.part_name}</p>
                      {run.oem_or_sku && (
                        <p className="text-xs font-mono text-gray-400">{run.oem_or_sku}</p>
                      )}
                    </td>
                    <td className="px-6 py-4 text-xs text-gray-600 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                        <span>{run.pickup_details?.name || 'Logivis Central Warehouse'}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#C2002F] shrink-0" />
                        <span>
                          {run.service_center_details?.center_name ||
                            run.service_center_name ||
                            'Service Center'}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm font-semibold text-gray-700">
                      {run.quantity}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-gray-400" />
                        {formatTimestamp(run.created_at)}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700 border border-emerald-200/60">
                        Delivered
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
