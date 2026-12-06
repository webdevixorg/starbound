'use client';

import dynamic from 'next/dynamic';
import { Suspense } from 'react';
import HeaderSkeleton from './HeaderSkeleton';

const Header = dynamic(() => import('./Header'), {
  loading: () => <HeaderSkeleton />,
});

interface DynamicHeaderProps {
  layout: 'default' | 'dashboard' | 'full-width';
}

export default function DynamicHeader({ layout }: DynamicHeaderProps) {
  return (
    <Suspense fallback={<HeaderSkeleton />}>
      <Header layout={layout} />
    </Suspense>
  );
}
