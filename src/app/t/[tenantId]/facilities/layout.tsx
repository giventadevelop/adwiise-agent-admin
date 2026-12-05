import type { ReactNode } from 'react';
import '@adwiise/site-features/styles.css';

/** Plain hub frame for the shared Facility Rentals page (package default --sf-* theme). */
export default function HubFacilityRentalsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50 py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">{children}</div>
    </div>
  );
}
