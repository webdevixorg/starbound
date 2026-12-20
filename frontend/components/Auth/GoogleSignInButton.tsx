'use client';

import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import GoogleIcon from '@/components/UI/Icons/Google';
import {
  extractApiError,
  fetchPublicIntegrationConfig,
  signInWithGoogleCredential,
} from '@/services/apiIntegrations';
import { useAuth } from '@/context/AuthContext';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (opts: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            el: HTMLElement,
            opts: Record<string, string | number | boolean>,
          ) => void;
          prompt: () => void;
        };
      };
    };
  }
}

interface Props {
  disabled?: boolean;
  label?: string;
}

export default function GoogleSignInButton({ disabled, label = 'Sign in with Google' }: Props) {
  const { signin } = useAuth();
  const btnRef = useRef<HTMLDivElement | null>(null);
  const [clientId, setClientId] = useState<string>(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '');
  const [gsiReady, setGsiReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    fetchPublicIntegrationConfig().then((cfg) => {
      if (!mounted) return;
      const cid = cfg?.google_oauth?.client_id || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';
      if (cid) setClientId(cid);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!clientId || typeof window === 'undefined') return;

    const handleCredential = async (response: { credential?: string }) => {
      if (!response.credential) {
        toast.error('Google Sign-In did not return a valid token.');
        return;
      }
      try {
        setBusy(true);
        const data = await signInWithGoogleCredential(response.credential);
        if (data.access && data.refresh) {
          signin({ access: data.access, refresh: data.refresh });
          toast.success(data.created ? 'Welcome to Logivis Automotive!' : 'Signed in with Google!');
        } else {
          toast.error('Google Sign-In failed: missing session token.');
        }
      } catch (err) {
        toast.error(extractApiError(err, 'Google Sign-In failed.'));
      } finally {
        setBusy(false);
      }
    };

    const initGsi = () => {
      const gsi = window.google?.accounts?.id;
      if (!gsi || !btnRef.current) return;
      gsi.initialize({
        client_id: clientId,
        callback: handleCredential,
      });
      btnRef.current.innerHTML = '';
      gsi.renderButton(btnRef.current, {
        theme: 'outline',
        size: 'large',
        width: 280,
        text: 'signin_with',
        shape: 'rectangular',
      });
      setGsiReady(true);
    };

    if (window.google?.accounts?.id) {
      initGsi();
      return;
    }

    const existing = document.getElementById('google-gsi-client') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', initGsi);
      return () => existing.removeEventListener('load', initGsi);
    }

    const script = document.createElement('script');
    script.id = 'google-gsi-client';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGsi;
    document.head.appendChild(script);
  }, [clientId, signin]);

  if (clientId) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-12">
        <div ref={btnRef} className={busy || disabled ? 'opacity-50 pointer-events-none' : ''} />
        {!gsiReady && (
          <button
            type="button"
            disabled
            className="flex-1 flex items-center justify-center px-4 h-12 bg-blue-50 text-blue-600 rounded-md text-sm font-medium"
          >
            <GoogleIcon className="mr-2" />
            Loading Google Sign-In...
          </button>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      aria-label={label}
      onClick={() =>
        toast.info('Google Sign-In is ready — add your Google OAuth Client ID in Admin → Integrations & Keys.')
      }
      className="flex-1 flex items-center justify-center px-4 h-12 bg-blue-100 hover:bg-blue-200 text-blue-600 rounded-md text-sm font-medium transition"
      disabled={disabled || busy}
    >
      <GoogleIcon className="mr-2" />
      {label}
    </button>
  );
}
