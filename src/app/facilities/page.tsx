import FacilitiesPublicClient from './FacilitiesPublicClient';

export const metadata = {
  title: 'Facility Rentals',
  description: 'Browse and request rental of halls and facility spaces.',
};

export default function FacilitiesPublicPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Facility Rentals</h1>
        <p className="text-gray-600 mb-8">
          Request a hall or meeting space. An administrator will review your request; if a deposit is
          required you will receive payment instructions after approval.
        </p>
        <FacilitiesPublicClient />
      </div>
    </div>
  );
}
