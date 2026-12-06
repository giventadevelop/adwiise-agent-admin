import { Suspense } from 'react';
import FacilitiesAdminClient from './FacilitiesAdminClient';
import AdminNavigation from '@/components/AdminNavigation';
import HubPublicBookingLink from './HubPublicBookingLink';

export default function FacilitiesAdminPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="w-full max-w-none mx-auto px-3 sm:px-6 lg:px-8">
        <AdminNavigation contextLine="Facility spaces, rates, blackouts, and booking requests for this tenant." />
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Facility Rentals</h1>
        <p className="text-gray-600 mb-8">
          Manage rentable spaces, rate plans, blackouts, and booking requests (request → approve → deposit → confirm).
        </p>
        <HubPublicBookingLink />
        <Suspense fallback={<p className="text-gray-500">Loading facility console…</p>}>
          <FacilitiesAdminClient />
        </Suspense>
      </div>
    </div>
  );
}
