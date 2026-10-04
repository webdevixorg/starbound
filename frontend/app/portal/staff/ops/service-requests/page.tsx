'use client';

import React, { useEffect, useState } from 'react';
import axiosInstance from '@/services/AxiosInstance';

interface ServiceRequest {
  id: string;
  part_name: string;
  oem_or_sku: string;
  quantity: number;
  urgency: string;
  status: string;
  created_at: string;
  service_center: number;
  service_center_name?: string;
}

export default function ServiceRequestsPage() {
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchRequests = async () => {
      try {
        const response = await axiosInstance.get('/staff/dispatch/ops-overview/');
        setRequests(response.data.requests);
      } catch (err) {
        console.error('Failed to fetch requests:', err);
        setError('Failed to load service requests.');
      } finally {
        setLoading(false);
      }
    };
    fetchRequests();
  }, []);

  const [selectedRequest, setSelectedRequest] = useState<ServiceRequest | null>(null);

  const handleOpenModal = (req: ServiceRequest) => setSelectedRequest(req);
  const handleCloseModal = () => setSelectedRequest(null);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 md:p-8 relative">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Service Requests</h1>
          <p className="text-gray-500 text-sm mt-1">Monitor all service center part orders</p>
        </div>
      </div>

      {loading ? (
        <div className="animate-pulse space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-16 bg-gray-100 rounded-xl"></div>
          ))}
        </div>
      ) : error ? (
        <div className="p-4 bg-red-50 text-red-600 rounded-xl border border-red-100">{error}</div>
      ) : requests.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed border-gray-200 rounded-2xl">
          <p className="text-gray-500 font-medium">No service requests found.</p>
        </div>
      ) : (
        <div className="w-full">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-100 text-sm font-semibold text-gray-500 bg-gray-50/50">
                <th className="py-4 px-4 rounded-tl-xl">Service Center</th>
                <th className="py-4 px-4">Part Name / SKU</th>
                <th className="py-4 px-4">Qty</th>
                <th className="py-4 px-4">Urgency</th>
                <th className="py-4 px-4">Status</th>
                <th className="py-4 px-4">Created At</th>
                <th className="py-4 px-4 rounded-tr-xl text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {requests.map((req) => (
                <tr key={req.id} className="hover:bg-gray-50/50 transition-colors group">
                  <td className="py-4 px-4 font-semibold text-gray-800">
                    <button 
                      onClick={() => handleOpenModal(req)}
                      className="hover:text-[#e05c0b] transition-colors focus:outline-none text-left"
                    >
                      {req.service_center_name || `ID: ${req.service_center}`}
                    </button>
                  </td>
                  <td className="py-4 px-4">
                    <p className="font-medium text-gray-900">{req.part_name}</p>
                    {req.oem_or_sku && <p className="text-xs text-gray-500">SKU: {req.oem_or_sku}</p>}
                  </td>
                  <td className="py-4 px-4 font-semibold text-gray-700">{req.quantity}</td>
                  <td className="py-4 px-4">
                    <span className={`px-2.5 py-1 text-xs font-semibold rounded-md ${
                      req.urgency === 'urgent' ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-gray-700'
                    }`}>
                      {req.urgency.toUpperCase()}
                    </span>
                  </td>
                  <td className="py-4 px-4">
                    <span className={`px-3 py-1 text-xs font-medium rounded-full ${
                      req.status === 'delivered' ? 'bg-green-100 text-green-800' :
                      req.status === 'cancelled' ? 'bg-gray-100 text-gray-800' :
                      req.status === 'sourced' ? 'bg-blue-100 text-blue-800' :
                      'bg-yellow-100 text-yellow-800'
                    }`}>
                      {req.status.replace(/_/g, ' ').toUpperCase()}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-gray-500 whitespace-nowrap">
                    {new Date(req.created_at).toLocaleDateString()}
                  </td>
                  <td className="py-4 px-4 text-right">
                    <div className="relative group/btn inline-block">
                      <button 
                        onClick={() => handleOpenModal(req)}
                        className="p-2 text-gray-400 hover:text-[#e05c0b] hover:bg-orange-50 rounded-lg transition-all focus:outline-none"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </button>
                      <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2.5 py-1.5 bg-gray-900 text-white text-xs font-medium rounded-md opacity-0 group-hover/btn:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10 shadow-lg">
                        View Details
                        <div className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-0.5 border-4 border-transparent border-t-gray-900"></div>
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* View Details Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
              <h2 className="text-xl font-bold text-gray-900">Request Details</h2>
              <button onClick={handleCloseModal} className="text-gray-400 hover:text-gray-600 focus:outline-none">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <div>
                <p className="text-sm text-gray-500 font-medium">Service Center</p>
                <p className="text-gray-900 font-semibold">{selectedRequest.service_center_name || `ID: ${selectedRequest.service_center}`}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Part Name</p>
                  <p className="text-gray-900">{selectedRequest.part_name}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 font-medium">OEM / SKU</p>
                  <p className="text-gray-900">{selectedRequest.oem_or_sku || 'N/A'}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Quantity</p>
                  <p className="text-gray-900 font-bold">{selectedRequest.quantity}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 font-medium">Urgency</p>
                  <span className={`px-2.5 py-0.5 mt-1 inline-flex text-xs font-semibold rounded-md ${
                    selectedRequest.urgency === 'urgent' ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-gray-700'
                  }`}>
                    {selectedRequest.urgency.toUpperCase()}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Status</p>
                  <span className={`px-2.5 py-0.5 mt-1 inline-flex text-xs font-medium rounded-full ${
                    selectedRequest.status === 'delivered' ? 'bg-green-100 text-green-800' :
                    selectedRequest.status === 'cancelled' ? 'bg-gray-100 text-gray-800' :
                    selectedRequest.status === 'sourced' ? 'bg-blue-100 text-blue-800' :
                    'bg-yellow-100 text-yellow-800'
                  }`}>
                    {selectedRequest.status.replace(/_/g, ' ').toUpperCase()}
                  </span>
                </div>
                <div>
                  <p className="text-sm text-gray-500 font-medium">Created At</p>
                  <p className="text-gray-900">{new Date(selectedRequest.created_at).toLocaleString()}</p>
                </div>
              </div>
            </div>
            
            <div className="px-6 py-4 border-t border-gray-50 bg-gray-50 flex justify-end">
              <button
                onClick={handleCloseModal}
                className="px-6 py-2 bg-gray-900 hover:bg-gray-800 text-white rounded-xl font-medium transition-colors focus:outline-none"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
