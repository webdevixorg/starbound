import React from 'react';
import type { Metadata } from 'next';
import { LOGIVIS_BRAND } from '@/config/brand';

export const metadata: Metadata = {
  title: 'Sign In',
  description: `Sign in to your ${LOGIVIS_BRAND.name} account to track island-wide orders, manage saved vehicles, and verify genuine OEM part fitment.`,
};

export default function SignInLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
