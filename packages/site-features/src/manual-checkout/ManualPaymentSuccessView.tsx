'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { formatInTimeZone } from 'date-fns-tz';
import type { SfEventDetails, SfManualPaymentRequest, SfTicketTransaction, SfTicketTransactionItem } from '../types';
import { useSiteFeaturesUI } from '../ui/SiteFeaturesProvider';
import { paymentMethodLabel } from './paymentMethods';

export interface ManualPaymentSuccessOptions {
  eventsBasePath?: string;
  /** Prefix of the site's backend proxy routes (default "/api/proxy"). */
  proxyBasePath?: string;
  defaultHeroImageUrl?: string;
}

export interface ManualPaymentSuccessViewProps {
  requestId: number;
  eventId: number;
  initialPaymentRequest: SfManualPaymentRequest;
  initialTicketTransaction?: SfTicketTransaction;
  initialEvent?: SfEventDetails;
  sendConfirmationEmail: (requestId: number) => Promise<{ success: boolean; error?: string }>;
  options?: ManualPaymentSuccessOptions;
}

const DEFAULT_TZ = 'America/New_York';

function formatTime(time?: string | null): string {
  if (!time) return '';
  if (/AM|PM/i.test(time)) return time;
  const [hourStr, minute] = time.split(':');
  let hour = parseInt(hourStr, 10);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  hour = hour % 12 || 12;
  return `${hour.toString().padStart(2, '0')}:${minute} ${ampm}`;
}

const ICONS: Record<string, ReactNode> = {
  check: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />,
  clock: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />,
  x: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />,
  calendar: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />,
  pin: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a2 2 0 01-2.828 0l-4.243-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z" />,
  ticket: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />,
  money: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />,
  dollar: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />,
  user: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />,
  mail: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />,
  info: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />,
  home: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />,
};

function Icon({ name, tone = 'accent' }: { name: keyof typeof ICONS; tone?: 'accent' | 'good' | 'warn' | 'bad' }) {
  return (
    <span className={`sf-icon-tile sf-icon-tile--${tone}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">{ICONS[name]}</svg>
    </span>
  );
}

function Detail({ icon, tone, label, children }: { icon: keyof typeof ICONS; tone?: 'accent' | 'good' | 'warn' | 'bad'; label: string; children: ReactNode }) {
  return (
    <div className="sf-detail">
      <Icon name={icon} tone={tone} />
      <div>
        <div className="sf-detail-label">{label}</div>
        <div className="sf-detail-value">{children}</div>
      </div>
    </div>
  );
}

export default function ManualPaymentSuccessView({
  requestId,
  eventId,
  initialPaymentRequest,
  initialTicketTransaction,
  initialEvent,
  sendConfirmationEmail,
  options = {},
}: ManualPaymentSuccessViewProps) {
  const { cn, components } = useSiteFeaturesUI();
  const { LocationDisplay } = components;
  const proxy = options.proxyBasePath ?? '/api/proxy';
  const defaultHero = options.defaultHeroImageUrl ?? '/images/default_placeholder_hero_image.jpeg';

  const paymentRequest = initialPaymentRequest;
  const ticketTransaction = initialTicketTransaction;
  const eventDetails = initialEvent;
  const [transactionItems, setTransactionItems] = useState<SfTicketTransactionItem[]>([]);
  const [ticketTypeNames, setTicketTypeNames] = useState<Record<number, string>>({});
  const [heroImageUrl, setHeroImageUrl] = useState<string | null>(null);
  const emailSentRef = useRef(false);

  const finalAmount = ticketTransaction?.finalAmount ?? paymentRequest.amountDue ?? 0;

  // Ticket lines: only items of the transaction linked to this payment request and event.
  useEffect(() => {
    const expectedId = paymentRequest.ticketTransactionId;
    if (!expectedId || !ticketTransaction || ticketTransaction.id !== expectedId || ticketTransaction.eventId !== eventId) {
      setTransactionItems([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const params = new URLSearchParams({ 'transactionId.equals': String(expectedId), size: '100' });
        const res = await fetch(`${proxy}/event-ticket-transaction-items?${params}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        const items = (Array.isArray(data) ? data : []).filter((item: SfTicketTransactionItem) => {
          const txId = item.eventTicketTransactionId || item.transactionId;
          return txId === expectedId && (!item.eventId || item.eventId === eventId);
        });
        if (cancelled) return;
        setTransactionItems(items);

        const ids = [...new Set(items.map((i: SfTicketTransactionItem) => i.ticketTypeId).filter(Boolean))] as number[];
        const names: Record<number, string> = {};
        await Promise.all(
          ids.map(async (typeId) => {
            try {
              const r = await fetch(`${proxy}/event-ticket-types/${typeId}`, { cache: 'no-store' });
              names[typeId] = r.ok ? (await r.json()).name || `Ticket Type ${typeId}` : `Ticket Type ${typeId}`;
            } catch {
              names[typeId] = `Ticket Type ${typeId}`;
            }
          }),
        );
        if (!cancelled) setTicketTypeNames(names);
      } catch (err) {
        console.error('[sf/manual-payment-success] Error fetching transaction items:', err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ticketTransaction, eventId, paymentRequest.ticketTransactionId, proxy]);

  // Event flyer: home-page hero image first, then the regular hero image.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (const flag of ['isHomePageHeroImage', 'isHeroImage']) {
        try {
          const res = await fetch(`${proxy}/event-medias?eventId.equals=${eventId}&${flag}.equals=true`, { cache: 'no-store' });
          if (!res.ok) continue;
          const data = await res.json();
          const list = Array.isArray(data) ? data : data ? [data] : [];
          if (list[0]?.fileUrl) {
            if (!cancelled) setHeroImageUrl(list[0].fileUrl);
            return;
          }
        } catch (err) {
          console.error('[sf/manual-payment-success] Error fetching hero image:', err);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [eventId, proxy]);

  // Confirmation email: once per request per browser session.
  useEffect(() => {
    const key = `manual_payment_confirmation_email_sent_${requestId}`;
    if (emailSentRef.current || sessionStorage.getItem(key) === 'true' || paymentRequest.status !== 'REQUESTED') return;
    emailSentRef.current = true;
    sendConfirmationEmail(requestId)
      .then((result) => {
        if (result.success) sessionStorage.setItem(key, 'true');
        else emailSentRef.current = false;
      })
      .catch(() => {
        emailSentRef.current = false;
      });
  }, [requestId, paymentRequest.status, sendConfirmationEmail]);

  const confirmed = paymentRequest.status === 'RECEIVED';
  const voided = paymentRequest.status === 'VOIDED' || paymentRequest.status === 'CANCELLED';
  const email = ticketTransaction?.email || '';
  const customerName = ticketTransaction?.firstName && ticketTransaction?.lastName ? `${ticketTransaction.firstName} ${ticketTransaction.lastName}` : '';
  const purchaseDate = ticketTransaction?.purchaseDate || paymentRequest.createdAt || '';
  const reference = ticketTransaction?.transactionReference || (paymentRequest.id ? `MANUAL-${paymentRequest.id}` : '');
  const tz = eventDetails?.timezone || DEFAULT_TZ;
  const statusLabel = confirmed ? 'Confirmed' : paymentRequest.status === 'VOIDED' ? 'Voided' : paymentRequest.status === 'CANCELLED' ? 'Cancelled' : 'Pending Confirmation';

  return (
    <div className={cn('root', 'sf-manual-success')} data-sf-feature="manual-payment-success">
      <div className={cn('flyer')}>
        {/* eslint-disable-next-line @next/next/no-img-element -- remote event flyer from the media API */}
        <img src={heroImageUrl || defaultHero} alt="Event flyer" className="sf-flyer-img" />
      </div>

      <div className="sf-container sf-stack">
        <div className={cn('card', 'sf-center')}>
          <Icon name={confirmed ? 'check' : 'clock'} tone={confirmed ? 'good' : 'warn'} />
          <h1 className={cn('title')}>{confirmed ? 'Payment Confirmed!' : 'Payment Request Submitted'}</h1>
          <p className="sf-lead">
            {confirmed ? (
              <>
                Your payment has been confirmed.{' '}
                {eventDetails && <>Your tickets for <strong>{eventDetails.title}</strong> are ready.</>}
                {email && <> A confirmation email with your tickets has been sent to <strong>{email}</strong>.</>}
              </>
            ) : (
              <>
                Thank you for your payment request.{' '}
                {eventDetails && <>Your request for tickets to <strong>{eventDetails.title}</strong> is pending confirmation.</>}
                {email && <> A confirmation email has been sent to <strong>{email}</strong>.</>}
              </>
            )}
          </p>
        </div>

        {eventDetails && (
          <div className={cn('card')} data-sf-part="event">
            <h2 className={cn('title')}>{eventDetails.title}</h2>
            {eventDetails.caption && <p className="sf-caption">{eventDetails.caption}</p>}
            <div className={cn('detailsGrid')}>
              {eventDetails.startDate && (
                <Detail icon="calendar" label="Date">{formatInTimeZone(eventDetails.startDate, tz, 'EEEE, MMMM d, yyyy')}</Detail>
              )}
              {eventDetails.startTime && (
                <Detail icon="clock" label="Time">
                  {formatTime(eventDetails.startTime)}
                  {eventDetails.endTime ? ` - ${formatTime(eventDetails.endTime)}` : ''} (
                  {formatInTimeZone(eventDetails.startDate || new Date().toISOString(), tz, 'zzz')})
                </Detail>
              )}
              {eventDetails.location && (
                <Detail icon="pin" label="Location"><LocationDisplay location={eventDetails.location} /></Detail>
              )}
            </div>
            {eventDetails.description && <p className="sf-body">{eventDetails.description}</p>}
          </div>
        )}

        <div className={cn('card')} data-sf-part="request-details">
          <h2 className={cn('title')}>Payment Request Details</h2>
          <div className={cn('detailsGrid')}>
            {reference && <Detail icon="ticket" label="Request #">{reference}</Detail>}
            <Detail icon="money" label="Payment Method">
              {paymentMethodLabel(paymentRequest.manualPaymentMethodType || paymentRequest.paymentMethodType)}
            </Detail>
            <Detail icon="dollar" label="Amount Due">${finalAmount.toFixed(2)}</Detail>
            <Detail icon={confirmed ? 'check' : voided ? 'x' : 'clock'} tone={confirmed ? 'good' : voided ? 'bad' : 'warn'} label="Status">
              <span className={confirmed ? 'sf-text-good' : voided ? 'sf-text-bad' : 'sf-text-warn'}>{statusLabel}</span>
            </Detail>
            {customerName && <Detail icon="user" label="Name">{customerName}</Detail>}
            {email && <Detail icon="mail" label="Email">{email}</Detail>}
            {purchaseDate && <Detail icon="calendar" label="Request Date">{new Date(purchaseDate).toLocaleString()}</Detail>}
          </div>
        </div>

        {transactionItems.length > 0 && (
          <div className={cn('card')} data-sf-part="ticket-summary">
            <h2 className={cn('title')}>Ticket Summary</h2>
            <div className="sf-table-wrap">
              <table className={cn('table')}>
                <thead>
                  <tr>
                    <th>Ticket Type</th>
                    <th className="sf-center">Quantity</th>
                    <th className="sf-right">Price</th>
                    <th className="sf-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {transactionItems.map((item) => (
                    <tr key={item.id}>
                      <td>{ticketTypeNames[item.ticketTypeId as number] || item.ticketType?.name || `Ticket Type ${item.ticketTypeId}`}</td>
                      <td className="sf-center">{item.quantity}</td>
                      <td className="sf-right">${item.pricePerUnit.toFixed(2)}</td>
                      <td className="sf-right sf-strong">${item.totalAmount.toFixed(2)}</td>
                    </tr>
                  ))}
                  <tr className="sf-table-total">
                    <td colSpan={3} className="sf-right">Total:</td>
                    <td className="sf-right">${finalAmount.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {paymentRequest.status === 'REQUESTED' && (paymentRequest.paymentInstructions || paymentRequest.paymentHandle) && (
          <div className={cn('notice', 'is-warning')} data-sf-part="instructions">
            <Icon name="info" tone="warn" />
            <div>
              <h3 className="sf-notice-title">How to pay</h3>
              {paymentRequest.paymentHandle && (
                <p>
                  <strong>{handleLabel(paymentRequest.paymentMethodType ?? paymentRequest.manualPaymentMethodType)}:</strong>{' '}
                  {paymentRequest.paymentHandle}
                </p>
              )}
              {paymentRequest.paymentInstructions && <p className="sf-pre">{paymentRequest.paymentInstructions}</p>}
            </div>
          </div>
        )}

        {paymentRequest.buyerNotes?.trim() && (
          <div className={cn('notice')} data-sf-part="buyer-notes">
            <div>
              <h3 className="sf-notice-title">Your notes for the organizer</h3>
              <p className="sf-pre">{paymentRequest.buyerNotes.trim()}</p>
            </div>
          </div>
        )}

        <div className={cn('notice', 'is-info')} data-sf-part="next-steps">
          <div>
            <h3 className="sf-notice-title">What&apos;s Next?</h3>
            <ul className="sf-list">
              {confirmed ? (
                <>
                  <li>Your payment has been confirmed by our team.</li>
                  <li>Your tickets have been sent to your email address.</li>
                  <li>Check your email for your tickets with QR code.</li>
                  <li>Present your QR code at the event for entry.</li>
                </>
              ) : (
                <>
                  <li>Please complete your payment using the method you selected.</li>
                  <li>Once your payment is confirmed by our team, you will receive your tickets via email.</li>
                  <li>Your tickets will include a QR code for event entry.</li>
                  <li>This is a payment request only. Your tickets will be issued after payment confirmation.</li>
                </>
              )}
            </ul>
          </div>
        </div>

        <div className="sf-actions sf-actions--center">
          <Link href="/" className={cn('submitButton', 'sf-button--inline')}>
            <span className="sf-submit-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">{ICONS.home}</svg>
            </span>
            <span>Return to Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Label for the saved pay-to handle, by method (check: where to send it; apps: who to send to). */
function handleLabel(methodType?: string | null): string {
  switch (methodType) {
    case 'CHECK':
      return 'Mail or hand in check to';
    case 'CASH':
      return 'Where to pay';
    case 'VENMO_MANUAL':
      return 'Venmo username';
    case 'CASH_APP_MANUAL':
      return 'Cash App $Cashtag';
    case 'ZELLE_MANUAL':
      return 'Send Zelle to';
    default:
      return 'Send payment to';
  }
}
