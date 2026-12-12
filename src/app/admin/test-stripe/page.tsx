import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import TestStripeClient from './TestStripeClient';
import AdminNavigation from '@/components/AdminNavigation';
import AdminPageShell from '@/components/admin/AdminPageShell';

export default async function TestStripePage() {
  const { userId } = await auth();

  if (!userId) {
    redirect('/sign-in');
  }

  return (
    <AdminPageShell maxWidth="7xl">
      <div className="max-w-4xl mx-auto px-4">
        {/* Admin Navigation */}
        <AdminNavigation currentPage="test-stripe" />

        <div className="bg-white rounded-lg shadow-md p-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-6">Test Stripe Transaction</h1>
          <TestStripeClient />
        </div>
      </div>
    </AdminPageShell>
  );
}