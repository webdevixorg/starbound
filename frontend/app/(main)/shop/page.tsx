import { Metadata } from 'next';
import React, { Suspense } from 'react';
import ShopClient from '@/components/PageComponents/Shop/ShopClient';
import ShopPageSkeleton from '@/components/PageComponents/Shop/ShopPageSkeleton';
import { LOGIVIS_BRAND } from '@/config/brand';

export const metadata: Metadata = {
  title: 'Shop Genuine Auto Parts',
  description:
    'Browse 74+ curated genuine maintenance parts and Tier-1 car care essentials for Toyota, Honda, Nissan, and Suzuki — with 1–2 business day island-wide courier delivery across Sri Lanka.',
  openGraph: {
    title: `Shop Genuine Auto Parts | ${LOGIVIS_BRAND.name}`,
    description:
      '100% genuine filters, spark plugs, brake pads, wipers, CVT fluids, and Tier-1 car care delivered island-wide across Sri Lanka.',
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
