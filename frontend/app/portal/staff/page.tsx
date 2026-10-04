'use client';

import React, { useEffect } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';

export default function StaffPortalRedirect() {
  const { staffType, role } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (staffType === 'operations_manager' || role === 'admin') {
      router.push('/portal/staff/ops');
    } else if (staffType === 'delivery_agent') {
      router.push('/portal/staff/agent');
    } else if (staffType) {
      // Fallback for other staff roles who don't have a specific dashboard yet
      router.push('/portal/staff/settings');
    }
  }, [staffType, role, router]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[400px]">
      <div className="animate-pulse flex flex-col items-center">
        <ShieldAlert className="w-10 h-10 text-orange-500 mb-4" />
        <p className="text-gray-500 font-medium">Redirecting to your workspace...</p>
      </div>
    </div>
  );
}
