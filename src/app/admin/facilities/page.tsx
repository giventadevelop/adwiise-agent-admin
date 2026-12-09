import { Suspense } from 'react';
import FacilitiesAdminClient from './FacilitiesAdminClient';
import AdminNavigation from '@/components/AdminNavigation';
import HubPublicBookingLink from './HubPublicBookingLink';

export default function FacilitiesAdminPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="w-full max-w-none mx-auto px-3 sm:px-6 lg:px-8">
        <AdminNavigation contextLine="Facility spaces, rates, blackouts, and booking requests for this tenant." />
        <header className="mb-8 rounded-2xl border-2 border-sky-200 bg-gradient-to-br from-sky-50 via-white to-teal-50 px-5 py-6 sm:px-8 sm:py-8 shadow-sm">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-sky-950 mb-2">
            Facility Rentals
          </h1>
          <p className="text-base sm:text-lg text-sky-900/80 max-w-3xl leading-relaxed">
            Manage rentable spaces, rate plans, blackouts, and booking requests (request → approve →
            deposit → confirm).
          </p>
        </header>
        <HubPublicBookingLink />
        <Suspense fallback={<p className="text-gray-500">Loading facility console…</p>}>
          <FacilitiesAdminClient />
        </Suspense>
      </div>
    </div>
  );
}
