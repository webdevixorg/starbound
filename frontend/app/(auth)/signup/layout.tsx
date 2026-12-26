import React from 'react';
import type { Metadata } from 'next';
import { LOGIVIS_BRAND } from '@/config/brand';

export const metadata: Metadata = {
  title: 'Create Account',
  description: `Create your ${LOGIVIS_BRAND.name} account to save vehicle chassis codes, track island-wide deliveries, and order genuine OEM auto parts.`,
};

export default function SignUpLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
