'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function StaffRootPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/staff/profile');
  }, [router]);

  return null;
}
