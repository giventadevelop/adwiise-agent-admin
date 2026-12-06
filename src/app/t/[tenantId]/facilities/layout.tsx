import type { ReactNode } from 'react';
import '@adwiise/site-features/styles.css';

/**
 * Hub frame for Facility Rentals — package `--sf-*` / `--sf-fr-*` tokens drive the look.
 * No outer max-width / side padding here: `.sf-container` sizes the form, and
 * `.sf-fr-brand-hero` full-bleeds to the viewport edges when a banner image is present.
 */
export default function HubFacilityRentalsLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className="min-h-screen w-full max-w-none overflow-x-clip pb-6 sm:pb-10"
      style={{
        background:
          'radial-gradient(ellipse at top, rgba(13,148,136,0.12), transparent 50%), linear-gradient(180deg, #eef6f5 0%, #f8fafc 40%, #f1f5f9 100%)',
      }}
    >
      {children}
    </div>
  );
}
