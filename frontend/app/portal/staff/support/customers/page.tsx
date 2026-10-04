'use client';

import React from 'react';
import { Users } from 'lucide-react';

export default function CustomersPage() {
  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-3">
        <div className="p-3 bg-green-100 rounded-xl">
          <Users className="w-6 h-6 text-green-600" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Customers</h2>
          <p className="text-gray-500 text-sm">Manage your customers tasks and workflows.</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center min-h-[400px] flex flex-col items-center justify-center">
        <Users className="w-16 h-16 text-gray-200 mb-4" />
        <h3 className="text-xl font-bold text-gray-700">Customers Dashboard</h3>
        <p className="text-gray-500 mt-2 max-w-md">
          This module is currently being provisioned for your staff role. Your customized customers interface will appear here shortly.
        </p>
      </div>
    </div>
  );
}
