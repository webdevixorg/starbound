import React from 'react';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen w-full bg-[#F4F7FB] text-[#0B1320]">
      {children}
    </div>
  );
}
