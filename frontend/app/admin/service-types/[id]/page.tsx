'use client';

import React, { useEffect, useState, use } from 'react';
import axiosInstance from '@/services/AxiosInstance';
import Link from 'next/link';

import { useSiteSettings } from '@/context/SiteSettingsContext';

interface ServiceCenterPricing {
  id: number;
  service_center: number;
  center_name: string;
  contact_name: string;
  phone: string;
  city: string;
  price: string;
  is_active: boolean;
}

interface ServiceType {
  id: number;
  name: string;
  description: string;
}

export default function ServiceTypeCentersPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const { id } = resolvedParams;
  
  const { convertPrice } = useSiteSettings();

  const [pricings, setPricings] = useState<ServiceCenterPricing[]>([]);
  const [serviceType, setServiceType] = useState<ServiceType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        // Fetch Service Type info
        const typeRes = await axiosInstance.get(`/service-types/${id}/`);
        setServiceType(typeRes.data);
        
        // Fetch Service Centers offering this
        const centersRes = await axiosInstance.get(`/service-types/${id}/service-centers/`);
        setPricings(centersRes.data);
      } catch (err) {
        console.error('Error fetching data:', err);
        setError('Failed to load data for this service type.');
      } finally {
        setLoading(false);
      }
    };
    
    if (id) {
      fetchData();
    }
  }, [id]);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 md:p-8">
      <div className="flex items-center gap-4 mb-6">
        <Link 
          href="/admin/service-types"
          className="p-2 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {serviceType ? serviceType.name : 'Service Centers'}
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            Service centers offering this service and their pricing
          </p>
        </div>
      </div>

      {loading ? (
        <div className="animate-pulse space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-16 bg-gray-100 rounded-xl"></div>
          ))}
        </div>
      ) : error ? (
        <div className="p-4 bg-red-50 text-red-600 rounded-xl border border-red-100">{error}</div>
      ) : pricings.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed border-gray-200 rounded-2xl">
          <p className="text-gray-500 font-medium">No service centers are currently offering this service.</p>
        </div>
      ) : (
        <div className="w-full">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-100 text-sm font-semibold text-gray-500 bg-gray-50/50">
                <th className="py-4 px-4 rounded-tl-xl">Center Name</th>
                <th className="py-4 px-4">Contact Person</th>
                <th className="py-4 px-4">City</th>
                <th className="py-4 px-4 rounded-tr-xl text-right">Price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {pricings.map((pricing) => (
                <tr key={pricing.id} className="hover:bg-gray-50/50 transition-colors group">
                  <td className="py-4 px-4 font-semibold text-gray-900">{pricing.center_name}</td>
                  <td className="py-4 px-4 text-gray-600">
                    <p>{pricing.contact_name}</p>
                    <p className="text-xs text-gray-400">{pricing.phone}</p>
                  </td>
                  <td className="py-4 px-4 text-gray-600">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full font-medium bg-blue-50 text-blue-700">
                      {pricing.city || 'N/A'}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-right font-bold text-green-600">
                    {convertPrice(pricing.price).formatted}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
