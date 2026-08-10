import React from 'react';
import '@/app/globals.css';
import '@splidejs/react-splide/css';
import '@/styles/main.scss';
import Providers from '@/components/Providers';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body suppressHydrationWarning={true}>
        <div id="root">
          <script
            dangerouslySetInnerHTML={{
              __html: `
                if (typeof window !== 'undefined') {
                  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = { isDisabled: true };
                }
              `,
            }}
          />
          <Providers>{children}</Providers>
        </div>
      </body>
    </html>
  );
}
