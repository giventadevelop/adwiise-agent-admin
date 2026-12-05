import FacilitiesAdminClient from './FacilitiesAdminClient';
import AdminBackButton from '@/components/admin/AdminBackButton';
import HubPublicBookingLink from './HubPublicBookingLink';

export default function FacilitiesAdminPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-6">
          <AdminBackButton href="/admin" label="Back to Admin" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Facility Rentals</h1>
        <p className="text-gray-600 mb-8">
          Manage rentable spaces, rate plans, blackouts, and booking requests (request → approve → deposit → confirm).
        </p>
        <HubPublicBookingLink />
        <FacilitiesAdminClient />
      </div>
    </div>
  );
}
