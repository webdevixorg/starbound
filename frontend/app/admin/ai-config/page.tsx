'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminAIConfigRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin/integrations');
  }, [router]);

  return (
    <div className="min-h-[300px] flex items-center justify-center text-sm text-gray-500">
      Redirecting to Integrations &amp; API Key Vault...
    </div>
  );
}
