'use client';

import React from 'react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { WishlistProvider } from '@/context/WishlistContext';
import { ModalProvider } from '@/context/ModalAlertContext';
import { ContentProvider } from '@/context/ContentContext';
import { SiteSettingsProvider } from '@/context/SiteSettingsContext';
import { VehicleProvider } from '@/context/VehicleContext';
import AppToastContainer from '@/components/Common/AppToastContainer';

interface ProvidersProps {
  children: React.ReactNode;
}

// Inner component that has access to auth context
function InnerProviders({ children }: ProvidersProps) {
  const { isAuthenticated } = useAuth();

  return (
    <SiteSettingsProvider>
      <VehicleProvider>
        <ModalProvider>
          <ContentProvider>
            <CartProvider>
              <WishlistProvider isAuthenticated={isAuthenticated}>
                {children}
                <AppToastContainer />
              </WishlistProvider>
            </CartProvider>
          </ContentProvider>
        </ModalProvider>
      </VehicleProvider>
    </SiteSettingsProvider>
  );
}

export default function Providers({ children }: ProvidersProps) {
  return (
    <AuthProvider>
      <InnerProviders>{children}</InnerProviders>
    </AuthProvider>
  );
}
