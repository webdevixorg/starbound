'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

interface RoleGuardProps {
  children: React.ReactNode;
  allowedRoles: string[];
}

export default function RoleGuard({ children, allowedRoles }: RoleGuardProps) {
  const { user, loading, role } = useAuth();
  const router = useRouter();
  
  // RoleGuard now directly checks the string role returned from AuthContext
  // The role was extracted from the JWT token
  const hasAccess = allowedRoles.includes(role || '') || role === 'admin';

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.push('/signin');
        return;
      }

      console.log('RoleGuard Check:', { role, allowedRoles, hasAccess, user });

      if (!hasAccess) {
        router.push('/unauthorized'); // or some dashboard
      }
    }
  }, [user, loading, router, allowedRoles, role, hasAccess]);

  if (loading || !user || !hasAccess) {
    return <div className="flex h-screen items-center justify-center">Loading...</div>;
  }

  return <>{children}</>;
}
