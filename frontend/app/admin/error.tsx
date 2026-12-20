'use client'; // Error boundaries must be Client Components

import React, { useEffect } from 'react';
import Link from 'next/link';
import { captureFrontendException } from '@/utils/sentry';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the error to console and Sentry error monitoring
    console.error('Route segment error caught:', error);
    captureFrontendException(error, { digest: error.digest, segment: 'admin' });
  }, [error]);

  return (
    <div className="min-h-[60vh] flex flex-col justify-center items-center px-4 py-16 sm:px-6 lg:px-8 font-sans bg-gray-50/50">
      <div className="max-w-md w-full text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-red-100 mb-6">
          <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h2 className="text-3xl font-extrabold text-gray-900 mb-3 tracking-tight">Oops! Something went wrong!</h2>
        <p className="text-lg text-gray-500 mb-8 max-w-sm mx-auto">
          We're sorry, but we encountered an unexpected error while loading this page.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <button
            onClick={() => reset()}
            className="inline-flex justify-center items-center px-6 py-3 border border-transparent text-base font-medium rounded-lg text-white bg-[#0e5b97] hover:bg-[#0a4575] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0e5b97] transition-colors shadow-sm"
          >
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex justify-center items-center px-6 py-3 border border-gray-300 shadow-sm text-base font-medium rounded-lg text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0e5b97] transition-colors"
          >
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
