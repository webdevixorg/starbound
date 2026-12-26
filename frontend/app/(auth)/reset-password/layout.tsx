import React from 'react';
import type { Metadata } from 'next';
import { LOGIVIS_BRAND } from '@/config/brand';

export const metadata: Metadata = {
  title: 'Reset Password',
  description: `Set a new password for your ${LOGIVIS_BRAND.name} account.`,
};

export default function ResetPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
