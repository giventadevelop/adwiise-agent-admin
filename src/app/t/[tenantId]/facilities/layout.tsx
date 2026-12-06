import type { ReactNode } from 'react';
import '@adwiise/site-features/styles.css';

/** Hub frame for Facility Rentals — package `--sf-*` / `--sf-fr-*` tokens drive the look. */
export default function HubFacilityRentalsLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className="min-h-screen py-10"
      style={{
        background:
          'radial-gradient(ellipse at top, rgba(13,148,136,0.12), transparent 50%), linear-gradient(180deg, #eef6f5 0%, #f8fafc 40%, #f1f5f9 100%)',
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">{children}</div>
    </div>
  );
}
