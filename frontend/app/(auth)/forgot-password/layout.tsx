import React from 'react';
import type { Metadata } from 'next';
import { LOGIVIS_BRAND } from '@/config/brand';

export const metadata: Metadata = {
  title: 'Forgot Password',
  description: `Reset your ${LOGIVIS_BRAND.name} account password securely via email.`,
};

export default function ForgotPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
