import { ReactNode } from 'react';
import Footer from '@/components/PageComponents/Footer';
import DynamicHeader from '@/components/PageComponents/Header/DynamicHeader';

export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="print:hidden">
        <DynamicHeader layout="default" />
      </div>
      <main className="mx-auto print:m-0 print:p-0">{children}</main>
      <div className="print:hidden">
        <Footer />
      </div>
    </>
  );
}
