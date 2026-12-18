import { fetchQrCodeUsageDetails } from './ApiServerActions';
import { QrCodeUsageDTO } from '@/types';
import CheckInFormClient from './CheckInFormClient';
import { FaCalendarAlt, FaClock, FaTicketAlt, FaMoneyBillAlt } from 'react-icons/fa';
import LocationDisplay from '@/components/LocationDisplay';
import AdminBackButton from '@/components/admin/AdminBackButton';
import EventSectionTiles from '@/components/admin/EventSectionTiles';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';

function formatDate(dateStr?: string) {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}
function formatTimeRange(start?: string, end?: string) {
  if (!start || !end) return '-';
  return `${start} - ${end}`;
}
function formatDateTime(dateStr?: string) {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleString();
}

function getTicketTypeName(ticketTypeId: number | undefined, eventTicketTypes: any[] | undefined) {
  if (!ticketTypeId || !eventTicketTypes) return '-';
  const found = eventTicketTypes.find(tt => tt.id === ticketTypeId);
  return found?.name || '-';
}

export default async function QrCodeScanPage({ params }: { params: Promise<{ eventId: string; transactionId: string }> | { eventId: string; transactionId: string } }) {
  // Await params for Next.js 15+ compatibility
  const resolvedParams = typeof params.then === 'function' ? await params : params;
  const { eventId, transactionId } = resolvedParams;
  let qrCodeUsage: QrCodeUsageDTO | null = null;
  let fetchError: string | null = null;
  try {
    qrCodeUsage = await fetchQrCodeUsageDetails(eventId, transactionId);
  } catch (err: any) {
    console.error('[QrCodeScanPage] Failed to load check-in', { eventId, transactionId, err });
    if (err?.status === 404) {
      fetchError = 'No ticket or check-in record found for this QR code or transaction.';
    } else {
      fetchError = 'An error occurred while loading check-in details. Please try again later.';
    }
  }
  if (!qrCodeUsage && !fetchError) {
    fetchError = 'No ticket or check-in record found for this QR code or transaction.';
  }

  if (fetchError) {
    return (
      <div className="max-w-2xl mx-auto px-8 pt-[calc(var(--header-bar-height,4.5rem)+3rem)] pb-16 text-center">
        <div className="text-3xl font-bold text-red-600 mb-4">Check-In Not Found</div>
        <div className="text-lg text-gray-700 mb-8">{fetchError}</div>
        <div className="text-gray-500">Please verify the QR code or transaction link and try again. If you believe this is an error, contact event support.</div>
      </div>
    );
  }
  if (!qrCodeUsage) return null;

  const event = qrCodeUsage.eventDetails;
  const eventTicketTypes = qrCodeUsage.eventTicketTypes || [];
  const transaction = qrCodeUsage.transaction;
  const items = qrCodeUsage.items || [];
  const checkedIn = transaction?.status === 'CHECKED_IN' || !!qrCodeUsage.usedAt;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-[calc(var(--header-bar-height,4.5rem)+2rem)] pb-8 space-y-6">
      <AdminBreadcrumb
        accent="emerald-teal"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: event?.title || `Event #${eventId}`, href: `/admin/events/${eventId}/tickets/list`, tone: 'sky' },
          { label: `Transaction #${transactionId}`, tone: 'teal' },
        ]}
      />

      <AdminPageHero
        tone="emerald-teal"
        className="mb-0"
        badges={[
          { label: 'Ticket Check-In', tone: 'teal', uppercase: true },
          { label: checkedIn ? 'Checked In' : 'Ready to Check In', tone: checkedIn ? 'emerald' : 'amber' },
          { label: `TX #${transactionId}`, tone: 'indigo' },
        ]}
        title={event?.title || 'Ticket Check-In'}
        description={event?.caption || `Verify and process check-in for transaction #${transactionId}.`}
        actions={
          <AdminBackButton
            href={`/admin/events/${eventId}/tickets/list`}
            label="Back to Tickets"
          />
        }
      />

      <EventSectionTiles
        eventId={eventId}
        showTickets
        showDiscounts={false}
        showCheckIn
        showAgenda={false}
      />

      {/* Event Details Card */}
      {event && (
        <AdminViewSectionCard
          title="Event Details"
          subtitle={`Event ID: ${eventId}`}
          tone={ADMIN_VIEW_TONES.sky}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          }
        >
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900 mb-2">{event.title}</div>
            {event.caption && <div className="text-lg font-semibold text-teal-700 mb-2">{event.caption}</div>}
            <div className="flex flex-col sm:flex-row justify-center items-center gap-4 mb-2 text-base text-gray-700">
              <span className="flex items-center gap-2"><FaCalendarAlt /> {formatDate(event.startDate)}</span>
              <span className="flex items-center gap-2"><FaClock /> {formatTimeRange(event.startTime, event.endTime)}</span>
              {event.location && <span className="flex items-center gap-2"><LocationDisplay location={event.location} /></span>}
            </div>
            {event.description && <div className="mt-2 text-gray-700">{event.description}</div>}
          </div>
        </AdminViewSectionCard>
      )}

      {/* Transaction Summary Card */}
      <AdminViewSectionCard
        title="Transaction Summary"
        subtitle={`Transaction ID: ${transactionId}`}
        tone={ADMIN_VIEW_TONES.teal}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
          </svg>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="text-gray-500 text-sm">Name</div>
            <div className="font-semibold">{transaction?.firstName} {transaction?.lastName}</div>
          </div>
          <div>
            <div className="text-gray-500 text-sm">Amount Paid</div>
            <div className="font-semibold">${transaction?.totalAmount?.toFixed(2) ?? '-'}</div>
          </div>
          <div>
            <div className="text-gray-500 text-sm">Date of Purchase</div>
            <div className="font-semibold">{formatDateTime(transaction?.purchaseDate)}</div>
          </div>
          {(transaction?.checkInStatus === 'CHECKED_IN' || qrCodeUsage.usedAt) && (
            <>
              <div>
                <div className="text-gray-500 text-sm">Check-In Status</div>
                <div className="font-semibold text-green-700">{transaction?.checkInStatus ?? '-'}</div>
              </div>
              <div>
                <div className="text-gray-500 text-sm">Number of Guests Checked In</div>
                <div className="font-semibold">{transaction?.numberOfGuestsCheckedIn ?? '-'}</div>
              </div>
              <div>
                <div className="text-gray-500 text-sm">Check-In Time</div>
                <div className="font-semibold">{formatDateTime(transaction?.checkInTime)}</div>
              </div>
            </>
          )}
        </div>
      </AdminViewSectionCard>

      {/* Ticket Breakdown Card */}
      <AdminViewSectionCard
        title="Ticket Breakdown"
        subtitle={`${items.length} line item${items.length === 1 ? '' : 's'}`}
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        }
      >
        <div className="overflow-x-auto">
        <table className="min-w-full">
          <thead>
            <tr className="text-left text-gray-500 text-sm">
              <th className="py-2">Ticket Type</th>
              <th className="py-2">Quantity</th>
              <th className="py-2">Price Per Unit</th>
              <th className="py-2">Total</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => (
              <tr key={idx} className="border-t">
                <td className="py-2">{item.ticketType?.name || getTicketTypeName(item.ticketTypeId, eventTicketTypes)}</td>
                <td className="py-2">{item.quantity}</td>
                <td className="py-2">${item.pricePerUnit?.toFixed(2) ?? '-'}</td>
                <td className="py-2">${(item.pricePerUnit && item.quantity) ? (item.pricePerUnit * item.quantity).toFixed(2) : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </AdminViewSectionCard>

      {/* Check-In Form */}
      <CheckInFormClient
        eventId={eventId}
        transactionId={transactionId}
        qrCodeUsage={qrCodeUsage}
        transaction={transaction}
        items={items}
      />
    </div>
  );
}