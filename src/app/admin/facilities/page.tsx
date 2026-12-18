import { Suspense } from 'react';
import FacilitiesAdminClient from './FacilitiesAdminClient';
import AdminNavigation from '@/components/AdminNavigation';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminBackButton from '@/components/admin/AdminBackButton';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import HubPublicBookingLink from './HubPublicBookingLink';

export default function FacilitiesAdminPage() {
  return (
    <AdminPageShell maxWidth="7xl">
      <AdminNavigation contextLine="Facility spaces, rates, blackouts, and booking requests for this tenant." />
      <AdminBreadcrumb
        accent="sky-emerald"
        className="mb-6 mt-4"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          {
            label: 'Facility Rentals',
            tone: 'sky',
            icon: (
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            ),
          },
        ]}
      />
      <AdminPageHero
        tone="sky-indigo"
        title="Facility Rentals"
        description="Manage rentable spaces, rate plans, blackouts, and booking requests (request → approve → deposit → confirm)."
        badges={[
          { label: 'Rentals', tone: 'sky', uppercase: true },
          { label: 'Spaces & bookings', tone: 'teal' },
        ]}
        actions={<AdminBackButton href="/admin" label="Back to Admin" />}
      />
      <HubPublicBookingLink />
      <AdminViewSectionCard
        title="Facility management console"
        subtitle="Switch tabs to manage bookings, spaces, rate plans, and blackout dates."
        tone={ADMIN_VIEW_TONES.teal}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
          </svg>
        }
      >
        <Suspense fallback={<p className="text-gray-500">Loading facility console…</p>}>
          <FacilitiesAdminClient />
        </Suspense>
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
