import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { isRedirectError } from 'next/dist/client/components/redirect-error';
import ManualPaymentDetailClient from './ManualPaymentDetailClient';
import { fetchManualPaymentByIdServer } from '../ApiServerActions';
import AdminPageShell from '@/components/admin/AdminPageShell';

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ eventId?: string }>;
}

export default async function ManualPaymentDetailPage({ params, searchParams }: PageProps) {
  // Next.js 15+ requires awaiting params
  const resolvedParams = typeof params.then === 'function' ? await params : params;
  const resolvedSearch =
    searchParams && typeof (searchParams as Promise<unknown>).then === 'function'
      ? await searchParams
      : ((searchParams as { eventId?: string } | undefined) ?? {});
  const paymentId = parseInt(resolvedParams.id);
  const eventId = resolvedSearch?.eventId;

  if (isNaN(paymentId)) {
    redirect('/admin/manual-payments');
  }

  // Fetch payment data
  let payment = null;
  let error: string | null = null;
  try {
    payment = await fetchManualPaymentByIdServer(paymentId, { eventId });
  } catch (err: any) {
    // CRITICAL: redirect() throws NEXT_REDIRECT — must rethrow or navigation breaks
    if (isRedirectError(err)) {
      throw err;
    }
    error = err.message || 'Failed to load manual payment';
  }

  if (!payment && !error) {
    redirect(eventId ? `/admin/manual-payments?eventId=${eventId}` : '/admin/manual-payments');
  }

  return (
    <AdminPageShell maxWidth="7xl">
      <div className="bg-white rounded-xl shadow-lg p-6 sm:p-8">
        <Suspense fallback={<div className="text-center py-8">Loading payment details...</div>}>
          <ManualPaymentDetailClient
            initialPayment={payment}
            initialError={error}
          />
        </Suspense>
      </div>
    </AdminPageShell>
  );
}
