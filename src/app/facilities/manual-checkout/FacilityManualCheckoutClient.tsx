'use client';

import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type {
  FacilityBookingDTO,
  FacilityManualPaymentMethodDTO,
  FacilitySpaceDTO,
} from '@/types/facility';
import {
  createFacilityManualPaymentRequestServer,
  fetchFacilityBookingByIdForCheckoutServer,
  fetchFacilityManualPaymentMethodsCheckoutServer,
  fetchFacilitySpaceByIdForCheckoutServer,
} from '@/app/admin/facilities/ApiServerActions';
import { spaceBrandingImageUrl } from '@adwiise/site-features/facility-rentals';
import '@adwiise/site-features/styles.css';
import { getClientTenantId } from '@/lib/env';

const METHOD_LABELS: Record<string, string> = {
  ZELLE_MANUAL: 'Zelle',
  VENMO_MANUAL: 'Venmo',
  CASH_APP_MANUAL: 'Cash App',
  CASH: 'Cash',
  CHECK: 'Check',
  OTHER_MANUAL: 'Other',
};

export default function FacilityManualCheckoutClient({
  spaceId,
  bookingId,
  tenantId: tenantIdProp,
  backHref = '/facilities',
}: {
  spaceId: number;
  bookingId?: number | null;
  tenantId?: string | null;
  backHref?: string;
}) {
  const [space, setSpace] = useState<FacilitySpaceDTO | null>(null);
  const [booking, setBooking] = useState<FacilityBookingDTO | null>(null);
  const [methods, setMethods] = useState<FacilityManualPaymentMethodDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState('');
  const [buyerNotes, setBuyerNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const tenantId = tenantIdProp || getClientTenantId();

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const [spaceRow, methodRows, bookingRow] = await Promise.all([
          fetchFacilitySpaceByIdForCheckoutServer(spaceId, tenantId),
          fetchFacilityManualPaymentMethodsCheckoutServer(spaceId, tenantId),
          bookingId != null && Number.isFinite(bookingId)
            ? fetchFacilityBookingByIdForCheckoutServer(bookingId, tenantId)
            : Promise.resolve(null),
        ]);
        setSpace(spaceRow);
        setBooking(bookingRow);
        const enabled = methodRows.filter((m) => m.isEnabled !== false);
        setMethods(enabled);
        if (enabled[0]) setSelectedType(enabled[0].paymentMethodType);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    })();
  }, [spaceId, bookingId, tenantId]);

  const selected = useMemo(
    () => methods.find((m) => m.paymentMethodType === selectedType) || null,
    [methods, selectedType]
  );

  const amountDue = useMemo(() => {
    const fromBooking = booking?.depositAmount != null ? Number(booking.depositAmount) : NaN;
    if (Number.isFinite(fromBooking) && fromBooking > 0) return fromBooking;
    return 0;
  }, [booking]);

  const manualOk =
    space &&
    (space.paymentFlowMode === 'MANUAL_ONLY' ||
      space.paymentFlowMode === 'HYBRID' ||
      space.manualPaymentEnabled);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !tenantId) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await createFacilityManualPaymentRequestServer({
        tenantId,
        facilitySpaceId: spaceId,
        facilityBookingId: bookingId ?? null,
        amountDue,
        manualPaymentMethodType: selected.paymentMethodType,
        paymentHandle: selected.paymentHandle || undefined,
        paymentInstructions: selected.instructions || undefined,
        buyerNotes: buyerNotes.trim() || undefined,
        requesterEmail: booking?.requesterEmail || undefined,
        requesterName: booking?.requesterName || undefined,
        requesterPhone: booking?.requesterPhone || undefined,
        status: 'REQUESTED',
      });
      // MP confirmation email is sent by the service on create — do not resend here.
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <p className="text-gray-600">Loading payment instructions…</p>;
  }

  if (done) {
    return (
      <div className="rounded-xl border border-green-200 bg-green-50 p-6 space-y-3">
        <h2 className="text-xl font-semibold text-green-900">Payment noted</h2>
        <p className="text-green-800">
          Thanks. We recorded your offline payment choice
          {selectedType ? ` (${METHOD_LABELS[selectedType] || selectedType})` : ''}. Staff will
          confirm when the deposit is received. Check your email for payment instructions.
        </p>
        <Link href={backHref} className="text-indigo-700 font-semibold hover:underline">
          Back to facility rentals
        </Link>
      </div>
    );
  }

  const brandHeroUrl = spaceBrandingImageUrl(space);

  return (
    <div className="space-y-6 max-w-2xl sf-facility-rentals">
      {brandHeroUrl ? (
        <div className="sf-fr-brand-hero" data-sf-part="space-brand-hero">
          <img
            src={brandHeroUrl}
            alt={space?.name ? `${space.name} banner` : 'Facility banner'}
          />
        </div>
      ) : null}
      <div>
        <Link href={backHref} className="text-sm text-indigo-700 hover:underline">
          ← Back to facility rentals
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-3">Pay deposit offline</h1>
        <p className="text-gray-600 mt-1">
          {space?.name ? `Space: ${space.name}` : `Space #${spaceId}`}
          {bookingId != null ? ` · Booking #${bookingId}` : ''}
          {amountDue > 0
            ? ` · Deposit $${amountDue.toFixed(2)}${booking?.currency ? ` ${booking.currency}` : ''}`
            : ''}
        </p>
        {space?.addressText?.trim() ? (
          <p className="sf-fr-summary-row sf-fr-summary-row--location mt-3" data-sf-part="space-address">
            <span className="sf-fr-summary-kicker">Location</span>
            <span className="sf-fr-summary-location-text">{space.addressText.trim()}</span>
          </p>
        ) : null}
      </div>

      {error ? (
        <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</div>
      ) : null}

      {!manualOk ? (
        <p className="text-gray-700">
          This space is not configured for manual payments. Wait for approval email with next steps.
        </p>
      ) : methods.length === 0 ? (
        <p className="text-gray-700">
          No payment methods are configured yet. Staff will email deposit instructions after reviewing your
          request.
        </p>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 bg-white border border-gray-200 rounded-xl p-5">
          <fieldset className="space-y-3">
            <legend className="font-semibold text-gray-900">Choose how you will pay</legend>
            {methods.map((m) => (
              <label
                key={m.paymentMethodType}
                className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer ${
                  selectedType === m.paymentMethodType
                    ? 'border-teal-400 bg-teal-50'
                    : 'border-gray-200 bg-gray-50'
                }`}
              >
                <input
                  type="radio"
                  name="method"
                  checked={selectedType === m.paymentMethodType}
                  onChange={() => setSelectedType(m.paymentMethodType)}
                  className="mt-1"
                />
                <span>
                  <span className="font-semibold text-gray-900">
                    {METHOD_LABELS[m.paymentMethodType] || m.paymentMethodType}
                  </span>
                  {m.payeeName ? (
                    <span className="block text-sm text-gray-700">Pay to: {m.payeeName}</span>
                  ) : null}
                  {m.paymentHandle ? (
                    <span className="block text-sm text-gray-700">{m.paymentHandle}</span>
                  ) : null}
                  {m.instructions ? (
                    <span className="block text-sm text-gray-600 mt-1">{m.instructions}</span>
                  ) : null}
                </span>
              </label>
            ))}
          </fieldset>
          <div>
            <label htmlFor="buyer-notes" className="block text-sm font-medium text-gray-700 mb-1">
              Notes for staff (optional)
            </label>
            <textarea
              id="buyer-notes"
              rows={2}
              value={buyerNotes}
              onChange={(e) => setBuyerNotes(e.target.value)}
              className="w-full border border-gray-400 rounded-xl px-4 py-3"
              placeholder="e.g. Sent via Zelle this morning"
            />
          </div>
          <AdminLabeledIconButton
            label={submitting ? 'Submitting…' : 'I will pay this way'}
            intent="pay"
            type="submit"
            size="md"
            className="w-full sm:w-auto"
            disabled={submitting || !selectedType}
          />
        </form>
      )}
    </div>
  );
}
