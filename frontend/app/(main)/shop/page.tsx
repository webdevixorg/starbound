import { Metadata } from 'next';
import React, { Suspense } from 'react';
import ShopClient from '@/components/PageComponents/Shop/ShopClient';
import ShopPageSkeleton from '@/components/PageComponents/Shop/ShopPageSkeleton';

export const metadata: Metadata = {
  title: 'Shop | Starbound',
  description: 'Browse our collection of high-quality products and find exactly what you need.',
  openGraph: {
    title: 'Shop | Starbound',
    description: 'Browse our collection of high-quality products.',
    type: 'website',
  },
};

const ShopPage: React.FC = () => {
  return (
    <Suspense fallback={<ShopPageSkeleton />}>
      <ShopClient />
    </Suspense>
  );
};

export default ShopPage;
