'use client';

import React, { useEffect, useState } from 'react';
import axiosInstance from '@/services/AxiosInstance';
import Link from 'next/link';

interface ServiceCenter {
  id: number;
  center_name: string;
  contact_name: string;
  phone: string;
  address: string;
  city: string;
}

export default function ServiceCentersPage() {
  const [serviceCenters, setServiceCenters] = useState<ServiceCenter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchServiceCenters = async () => {
      try {
        const response = await axiosInstance.get('/admin-dashboard/service-centers/');
        setServiceCenters(response.data);
      } catch (err) {
        console.error('Failed to fetch service centers:', err);
        setError('Failed to load service centers.');
      } finally {
        setLoading(false);
      }
    };
    fetchServiceCenters();
  }, []);

  const [selectedCenter, setSelectedCenter] = useState<ServiceCenter | null>(null);

  const handleOpenModal = (center: ServiceCenter) => setSelectedCenter(center);
  const handleCloseModal = () => setSelectedCenter(null);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 md:p-8 relative">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Service Centers</h1>
          <p className="text-gray-500 text-sm mt-1">Manage all registered service centers</p>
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
      ) : serviceCenters.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed border-gray-200 rounded-2xl">
          <p className="text-gray-500 font-medium">No service centers found.</p>
        </div>
      ) : (
        <div className="w-full">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-100 text-sm font-semibold text-gray-500 bg-gray-50/50">
                <th className="py-4 px-4 rounded-tl-xl">Center Name</th>
                <th className="py-4 px-4">Contact</th>
                <th className="py-4 px-4">Phone</th>
                <th className="py-4 px-4">City</th>
                <th className="py-4 px-4 rounded-tr-xl text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {serviceCenters.map((sc) => (
                <tr key={sc.id} className="hover:bg-gray-50/50 transition-colors group">
                  <td className="py-4 px-4 font-medium text-gray-900">
                    <button 
                      onClick={() => handleOpenModal(sc)}
                      className="hover:text-[#e05c0b] transition-colors focus:outline-none text-left font-semibold"
                    >
                      {sc.center_name}
                    </button>
                  </td>
                  <td className="py-4 px-4 text-gray-600">{sc.contact_name}</td>
                  <td className="py-4 px-4 text-gray-600">{sc.phone}</td>
                  <td className="py-4 px-4 text-gray-600">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full font-medium bg-blue-50 text-blue-700">
                      {sc.city || 'N/A'}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-right">
                    <div className="relative group/btn inline-block">
                      <button 
                        onClick={() => handleOpenModal(sc)}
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
      {selectedCenter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
              <h2 className="text-xl font-bold text-gray-900">Service Center Details</h2>
              <button onClick={handleCloseModal} className="text-gray-400 hover:text-gray-600 focus:outline-none">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <div>
                <p className="text-sm text-gray-500 font-medium">Center Name</p>
                <p className="text-gray-900 font-semibold">{selectedCenter.center_name}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Contact Person</p>
                  <p className="text-gray-900">{selectedCenter.contact_name || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 font-medium">Phone Number</p>
                  <p className="text-gray-900">{selectedCenter.phone || 'N/A'}</p>
                </div>
              </div>
              <div>
                <p className="text-sm text-gray-500 font-medium">City</p>
                <p className="text-gray-900">{selectedCenter.city || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500 font-medium">Full Address</p>
                <p className="text-gray-900">{selectedCenter.address || 'No address provided'}</p>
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
