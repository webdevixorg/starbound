'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

export default function StaffSettingsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/staff/profile');
  }, [router]);

  return (
    <div className="flex items-center justify-center min-h-[300px]">
      <Loader2 className="w-6 h-6 animate-spin text-[#C2002F]" />
    </div>
  );
}
