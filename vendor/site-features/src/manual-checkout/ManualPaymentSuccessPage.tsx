import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import type { SfEventDetails, SfManualPaymentRequest, SfTicketTransaction } from '../types';
import ManualPaymentSuccessView, { type ManualPaymentSuccessOptions } from './ManualPaymentSuccessView';

export interface ManualPaymentSuccessAdapter {
  fetchPaymentRequest: (requestId: number) => Promise<{
    paymentRequest: SfManualPaymentRequest;
    ticketTransaction?: SfTicketTransaction;
    event?: SfEventDetails;
  } | null>;
  /** Site 'use server' action; idempotent on the backend. */
  sendConfirmationEmail: (requestId: number) => Promise<{ success: boolean; error?: string }>;
}

export interface ManualPaymentSuccessPageProps {
  params: Promise<{ id: string }> | { id: string };
  searchParams: Promise<{ requestId?: string }> | { requestId?: string };
  adapter: ManualPaymentSuccessAdapter;
  options?: ManualPaymentSuccessOptions;
}

function LoadingSkeleton() {
  return (
    <div className="sf-root sf-status-page">
      <div className="sf-card sf-status-card sf-skeleton" aria-busy="true">
        <div className="sf-skeleton-circle" />
        <div className="sf-skeleton-line sf-skeleton-line--wide" />
        <div className="sf-skeleton-line" />
      </div>
    </div>
  );
}

export default async function ManualPaymentSuccessPage({ params, searchParams, adapter, options }: ManualPaymentSuccessPageProps) {
  const { id: eventId } = await params;
  const { requestId: requestIdParam } = await searchParams;
  const base = options?.eventsBasePath ?? '/events';
  const backToCheckout = `${base}/${eventId}/manual-checkout`;

  const requestId = requestIdParam ? parseInt(requestIdParam, 10) : NaN;
  if (Number.isNaN(requestId)) redirect(backToCheckout);

  const data = await adapter.fetchPaymentRequest(requestId);
  if (!data?.paymentRequest || data.paymentRequest.eventId !== parseInt(eventId, 10)) {
    redirect(backToCheckout);
  }

  return (
    <Suspense fallback={<LoadingSkeleton />}>
      <ManualPaymentSuccessView
        requestId={requestId}
        eventId={parseInt(eventId, 10)}
        initialPaymentRequest={data.paymentRequest}
        initialTicketTransaction={data.ticketTransaction}
        initialEvent={data.event}
        sendConfirmationEmail={adapter.sendConfirmationEmail}
        options={options}
      />
    </Suspense>
  );
}
