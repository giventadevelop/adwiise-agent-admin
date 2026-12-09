import type { ReactNode } from 'react';
import '@adwiise/site-features/styles.css';
import './hub-facility-theme.css';

/**
 * Hub frame for Facility Rentals — package `--sf-*` / `--sf-fr-*` tokens drive the look.
 * `.hub-facility-rentals` applies a colorful multi-accent theme (see hub-facility-theme.css).
 * No outer max-width / side padding here: `.sf-container` sizes the form, and
 * `.sf-fr-brand-hero` full-bleeds to the viewport edges when a banner image is present.
 */
export default function HubFacilityRentalsLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className="hub-facility-rentals min-h-screen w-full max-w-none overflow-x-visible pb-6 sm:pb-10"
      style={{
        background:
          'radial-gradient(ellipse at top left, rgba(37, 99, 235, 0.12), transparent 48%), radial-gradient(ellipse at top right, rgba(249, 115, 22, 0.1), transparent 42%), radial-gradient(ellipse at bottom right, rgba(34, 197, 94, 0.1), transparent 45%), linear-gradient(180deg, #eff6ff 0%, #f8fafc 45%, #ecfdf5 100%)',
      }}
    >
      {children}
    </div>
  );
}
