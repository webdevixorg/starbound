import type { Metadata } from 'next';
import ObdCodesDirectoryClient from './ObdCodesDirectoryClient';

export const metadata: Metadata = {
  title: 'OBD-II Fault Codes (DTC) Lookup Sri Lanka | 18,600+ Codes | Logivis Automotive',
  description:
    'Free Sri Lanka OBD-II Diagnostic Trouble Code (DTC) lookup database with 18,600+ SAE J2012 & manufacturer codes for Toyota Aqua, Prius, Honda Vezel, Fit, Nissan Leaf, Suzuki Wagon R, and 30+ makes.',
  alternates: {
    canonical: 'https://www.logivis.com/obd-codes',
  },
};

export default function ObdCodesPage() {
  return <ObdCodesDirectoryClient />;
}
