'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatInTimeZone } from 'date-fns-tz';
import type { EventTicketTransactionDTO } from '@/types';
import { Modal } from '@/components/Modal';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import TicketDetailsModal from './TicketDetailsModal';
import TicketEditModal from './TicketEditModal';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import {
  deleteEventTicketTransactionServer,
  markTicketPaymentReceivedServer,
  refundTicketTransactionServer,
  revertTicketPaymentReceivedServer,
  sendAdminTicketEmailServer,
} from './ApiServerActions';

function formatPurchaseDate(value: string | null | undefined, timezone?: string | null): string {
  if (!value) return '';
  const tz = timezone?.trim() || 'America/New_York';
  try {
    return formatInTimeZone(new Date(value), tz, 'M/d/yyyy, h:mm:ss a zzz');
  } catch {
    return new Date(value).toLocaleString();
  }
}

const REFUND_REASONS = [
  'Duplicate purchase',
  'Customer request',
  'Event canceled',
  'Payment error',
  'Other',
];

function isIssuedTicketStatus(status?: string | null): boolean {
  const s = (status || '').toUpperCase();
  // TEST_DATA / DISPUTE are never treated as issued / QR-eligible
  return s === 'COMPLETED' || s === 'CONFIRMED' || s === 'PAID';
}

function isPendingLike(status?: string | null): boolean {
  const s = (status || '').toUpperCase();
  if (s === 'TEST_DATA' || s === 'DISPUTE') return false;
  return (
    ['PENDING', 'PENDING_PAYMENT', 'REQUESTED', 'AWAITING_PAYMENT', 'INITIATED'].includes(s) ||
    s.includes('PENDING')
  );
}

function statusBadgeClass(status?: string | null) {
  const s = (status || '').toUpperCase();
  if (s === 'COMPLETED') return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  if (s === 'REFUNDED') return 'bg-red-100 text-red-800 border-red-300';
  if (s === 'CANCELLED') return 'bg-orange-100 text-orange-800 border-orange-300';
  if (s === 'TEST_DATA') return 'bg-amber-100 text-amber-900 border-amber-400';
  if (s === 'DISPUTE') return 'bg-orange-200 text-orange-950 border-orange-500';
  if (s.includes('PENDING')) return 'bg-amber-100 text-amber-800 border-amber-300';
  return 'bg-blue-100 text-blue-800 border-blue-300';
}

function truncateComment(value?: string | null, max = 36) {
  const text = (value || '').trim().replace(/\s+/g, ' ');
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function isManualLikeTicket(
  ticket: EventTicketTransactionDTO,
  paymentFlowMode?: string | null,
  manualPaymentEnabled?: boolean
): boolean {
  if (ticket.stripePaymentIntentId) return false;
  const ref = (ticket.transactionReference || ticket.paymentReference || '').toUpperCase();
  if (ref.startsWith('MANUAL-') || ref.startsWith('TKTN') || ref.startsWith('ADMIN-MANUAL')) {
    return true;
  }
  if (paymentFlowMode === 'MANUAL_ONLY') return true;
  if (paymentFlowMode === 'HYBRID' && manualPaymentEnabled) return true;
  const method = (ticket.paymentMethod || '').toUpperCase();
  return (
    method.includes('MANUAL') ||
    method === 'CASH' ||
    method === 'CHECK' ||
    method.includes('ZELLE') ||
    method.includes('VENMO')
  );
}

function RefundModal({
  open,
  onClose,
  onConfirm,
  ticket,
  loading,
  error,
  selectedReason,
  onSelectReason,
  localError,
  showSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  ticket: EventTicketTransactionDTO | null;
  loading: boolean;
  error: string | null;
  selectedReason: string;
  onSelectReason: (reason: string) => void;
  localError: string | null;
  showSuccess: boolean;
}) {
  if (!open) return null;
  return (
    <Modal open={open} onClose={onClose} title={undefined}>
      <div className="relative p-6 text-center">
        {showSuccess ? (
          <>
            <h2 className="text-xl font-bold mb-2">Refund Ticket Transaction</h2>
            <div className="flex flex-col items-center gap-2 text-green-600 font-semibold mb-4">
              <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <span>Refund complete</span>
            </div>
          </>
        ) : ticket ? (
          <>
            <h2 className="text-xl font-bold mb-2">Refund Ticket Transaction</h2>
            <div className="mb-4 text-gray-700">
              <span className="font-semibold">Transaction ID:</span> {ticket.id}
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">Select refund reason:</label>
              <select
                className="form-input w-full text-base"
                value={selectedReason}
                onChange={(e) => onSelectReason(e.target.value)}
                disabled={loading}
              >
                <option value="" disabled>
                  Select a reason
                </option>
                {REFUND_REASONS.map((reason) => (
                  <option key={reason} value={reason}>
                    {reason}
                  </option>
                ))}
              </select>
              {localError && <div className="text-red-500 text-sm mt-2">{localError}</div>}
            </div>
            {error && <div className="text-red-500 mb-2">{error}</div>}
            <div className="mt-6 flex flex-row gap-3 sm:gap-4">
              <button
                onClick={onClose}
                disabled={loading}
                className="flex-1 flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50"
                type="button"
              >
                <span className="font-semibold text-blue-700">Cancel</span>
              </button>
              <button
                onClick={onConfirm}
                disabled={loading}
                className="flex-1 flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50"
                type="button"
              >
                <span className="font-semibold text-green-700">
                  {loading ? 'Processing…' : 'Process Refund'}
                </span>
              </button>
            </div>
          </>
        ) : null}
      </div>
    </Modal>
  );
}

interface TicketTableClientProps {
  rows: EventTicketTransactionDTO[];
  eventId?: string | number;
  /** Event IANA timezone — used for Date column (e.g. America/New_York → EST). */
  timezone?: string | null;
  paymentFlowMode?: string | null;
  manualPaymentEnabled?: boolean;
  isPlatformSuperAdmin?: boolean;
}

function checkInPath(eventId: string | number, transactionId: string | number) {
  return `/admin/qrcode-scan/tickets/events/${eventId}/transactions/${transactionId}`;
}

export default function TicketTableClient({
  rows,
  eventId: eventIdProp,
  timezone,
  paymentFlowMode,
  manualPaymentEnabled,
  isPlatformSuperAdmin = false,
}: TicketTableClientProps) {
  const router = useRouter();
  const [sendingEmailId, setSendingEmailId] = useState<number | null>(null);
  const [emailSentId, setEmailSentId] = useState<number | null>(null);
  const [emailErrorId, setEmailErrorId] = useState<number | null>(null);
  const [emailErrorMessage, setEmailErrorMessage] = useState<string | null>(null);
  const [copiedCheckInId, setCopiedCheckInId] = useState<number | null>(null);
  const [markingId, setMarkingId] = useState<number | null>(null);
  const [markError, setMarkError] = useState<string | null>(null);

  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [refundTicket, setRefundTicket] = useState<EventTicketTransactionDTO | null>(null);
  const [refundLoading, setRefundLoading] = useState(false);
  const [refundError, setRefundError] = useState<string | null>(null);
  const [refundSelectedReason, setRefundSelectedReason] = useState('');
  const [refundShowSuccess, setRefundShowSuccess] = useState(false);
  const [refundLocalError, setRefundLocalError] = useState<string | null>(null);

  const [ticketDetailsModalOpen, setTicketDetailsModalOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<EventTicketTransactionDTO | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editTicket, setEditTicket] = useState<EventTicketTransactionDTO | null>(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTicket, setDeleteTicket] = useState<EventTicketTransactionDTO | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [revertOpen, setRevertOpen] = useState(false);
  const [revertTicket, setRevertTicket] = useState<EventTicketTransactionDTO | null>(null);
  const [reverting, setReverting] = useState(false);
  const [revertError, setRevertError] = useState<string | null>(null);

  async function handleSendEmail(ticket: EventTicketTransactionDTO) {
    setSendingEmailId(ticket.id || null);
    setEmailSentId(null);
    setEmailErrorId(null);
    setEmailErrorMessage(null);
    try {
      const result = await sendAdminTicketEmailServer(ticket);
      if (result.success) setEmailSentId(ticket.id || null);
      else {
        setEmailErrorId(ticket.id || null);
        setEmailErrorMessage(result.error || 'Email failed');
      }
    } catch (err: any) {
      setEmailErrorId(ticket.id || null);
      setEmailErrorMessage(err?.message || 'Email failed');
    } finally {
      setSendingEmailId(null);
    }
  }

  const handleMarkReceived = async (ticket: EventTicketTransactionDTO) => {
    if (!ticket.id) return;
    setMarkingId(ticket.id);
    setMarkError(null);
    try {
      await markTicketPaymentReceivedServer(ticket);
      router.refresh();
    } catch (err: any) {
      setMarkError(err?.message || 'Failed to mark payment received');
    } finally {
      setMarkingId(null);
    }
  };

  const handleRevertConfirm = async () => {
    if (!revertTicket?.id) return;
    setReverting(true);
    setRevertError(null);
    try {
      await revertTicketPaymentReceivedServer(revertTicket);
      setRevertOpen(false);
      setRevertTicket(null);
      router.refresh();
    } catch (err: any) {
      setRevertError(err?.message || 'Failed to revert ticket to pending');
    } finally {
      setReverting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTicket?.id) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteEventTicketTransactionServer(deleteTicket.id);
      setDeleteOpen(false);
      setDeleteTicket(null);
      router.refresh();
    } catch (err: any) {
      setDeleteError(err?.message || 'Failed to delete ticket');
    } finally {
      setDeleting(false);
    }
  };

  const handleRefundModalClose = () => {
    setRefundModalOpen(false);
    setRefundTicket(null);
    setRefundError(null);
    setRefundSelectedReason('');
    setRefundShowSuccess(false);
    setRefundLocalError(null);
  };

  const handleRefundProcess = async () => {
    if (!refundSelectedReason) {
      setRefundLocalError('Please select a refund reason.');
      return;
    }
    setRefundLocalError(null);
    setRefundLoading(true);
    setRefundError(null);
    try {
      await refundTicketTransactionServer(refundTicket!, refundSelectedReason);
      setRefundShowSuccess(true);
      setTimeout(() => {
        handleRefundModalClose();
        router.refresh();
      }, 1200);
    } catch (err: any) {
      setRefundError(err.message || 'Refund failed');
    } finally {
      setRefundLoading(false);
    }
  };

  const formatCurrency = (amount?: number | null) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(amount) || 0);

  const renderTicketActions = (ticket: EventTicketTransactionDTO) => {
    const resolvedEventId = eventIdProp ?? ticket.eventId;
    const showMarkReceived =
      isPendingLike(ticket.status) &&
      isManualLikeTicket(ticket, paymentFlowMode, manualPaymentEnabled);
    const showRevertPayment =
      isIssuedTicketStatus(ticket.status) &&
      !ticket.stripePaymentIntentId &&
      (isManualLikeTicket(ticket, paymentFlowMode, manualPaymentEnabled) ||
        (ticket.stripePaymentStatus || '').toLowerCase() === 'manual_received');
    const emailActionLabel = isIssuedTicketStatus(ticket.status)
      ? 'Send tickets and QR code'
      : 'Resend payment request';
    const showRefund =
      Boolean(ticket.stripePaymentIntentId) &&
      (ticket.status || '').toUpperCase() !== 'REFUNDED';
    const isRefunded = (ticket.status || '').toUpperCase() === 'REFUNDED';

    return (
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setSelectedTicket(ticket);
            setTicketDetailsModalOpen(true);
          }}
          className="flex flex-col items-center gap-1 focus:outline-none transition-all duration-300 hover:scale-110"
          title="View ticket"
          aria-label="View ticket"
        >
          <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-100 hover:bg-green-200 flex items-center justify-center">
            <svg className="w-6 h-6 text-green-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          </div>
          <span className="text-[10px] font-bold text-green-700">View</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setEditTicket(ticket);
            setEditOpen(true);
          }}
          className="flex flex-col items-center gap-1 focus:outline-none transition-all duration-300 hover:scale-110"
          title="Edit ticket"
          aria-label="Edit ticket"
        >
          <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-100 hover:bg-blue-200 flex items-center justify-center">
            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </div>
          <span className="text-[10px] font-bold text-blue-700">Edit</span>
        </button>
        {resolvedEventId && ticket.id != null && (
          <>
            <Link
              href={checkInPath(resolvedEventId, ticket.id)}
              className="flex flex-col items-center gap-1 focus:outline-none transition-all duration-300 hover:scale-110"
              title="Open check-in"
              aria-label="Open check-in"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-purple-100 hover:bg-purple-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
              </div>
              <span className="text-[10px] font-bold text-purple-700">Check-in</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                const path = checkInPath(resolvedEventId, ticket.id!);
                const absolute =
                  typeof window !== 'undefined' ? `${window.location.origin}${path}` : path;
                void navigator.clipboard.writeText(absolute).then(() => {
                  setCopiedCheckInId(ticket.id!);
                  setTimeout(() => setCopiedCheckInId(null), 2000);
                });
              }}
              className="flex flex-col items-center gap-1 focus:outline-none transition-all duration-300 hover:scale-110"
              title={copiedCheckInId === ticket.id ? 'Copied!' : 'Copy check-in link'}
              aria-label={copiedCheckInId === ticket.id ? 'Copied!' : 'Copy check-in link'}
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-orange-100 hover:bg-orange-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              </div>
              <span className="text-[10px] font-bold text-orange-700">
                {copiedCheckInId === ticket.id ? 'Copied' : 'Copy link'}
              </span>
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => handleSendEmail(ticket)}
          disabled={sendingEmailId === ticket.id}
          className="flex flex-col items-center gap-1 focus:outline-none transition-all duration-300 hover:scale-110 disabled:opacity-50"
          title={emailActionLabel}
          aria-label={emailActionLabel}
        >
          <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-indigo-100 hover:bg-indigo-200 flex items-center justify-center">
            <svg
              className={`w-6 h-6 text-indigo-600 ${sendingEmailId === ticket.id ? 'animate-spin' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <span className="text-[10px] font-bold text-indigo-700">
            {emailSentId === ticket.id ? 'Sent' : 'Email'}
          </span>
        </button>
        {showMarkReceived && (
          <button
            type="button"
            onClick={() => handleMarkReceived(ticket)}
            disabled={markingId === ticket.id}
            className="flex flex-col items-center gap-1 focus:outline-none transition-all duration-300 hover:scale-110 disabled:opacity-50"
            title="Mark payment received"
            aria-label="Mark payment received"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-emerald-100 hover:bg-emerald-200 flex items-center justify-center">
              <svg
                className={`w-6 h-6 text-emerald-600 ${markingId === ticket.id ? 'animate-spin' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <span className="text-[10px] font-bold text-emerald-700">Paid</span>
          </button>
        )}
        {showRevertPayment && (
          <button
            type="button"
            onClick={() => {
              setRevertTicket(ticket);
              setRevertError(null);
              setRevertOpen(true);
            }}
            disabled={reverting && revertTicket?.id === ticket.id}
            className="flex flex-col items-center gap-1 focus:outline-none transition-all duration-300 hover:scale-110 disabled:opacity-50"
            title="Revert payment back to pending"
            aria-label="Revert payment back to pending"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-fuchsia-100 hover:bg-fuchsia-200 flex items-center justify-center">
              <svg
                className="w-6 h-6 text-fuchsia-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3" />
              </svg>
            </div>
            <span className="text-[10px] font-bold text-fuchsia-700">Revert</span>
          </button>
        )}
        {showRefund && (
          <button
            type="button"
            onClick={() => {
              setRefundTicket(ticket);
              setRefundModalOpen(true);
              setRefundError(null);
            }}
            className="flex flex-col items-center gap-1 focus:outline-none transition-all duration-300 hover:scale-110"
            title="Refund (Stripe)"
            aria-label="Refund (Stripe)"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-rose-100 hover:bg-rose-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
            <span className="text-[10px] font-bold text-rose-700">Refund</span>
          </button>
        )}
        {isRefunded && (
          <span className="text-xs font-semibold text-gray-500 px-2" title="Already refunded">
            Refunded
          </span>
        )}
        {isPlatformSuperAdmin && (
          <button
            type="button"
            onClick={() => {
              setDeleteTicket(ticket);
              setDeleteError(null);
              setDeleteOpen(true);
            }}
            className="flex flex-col items-center gap-1 focus:outline-none transition-all duration-300 hover:scale-110"
            title="Permanently delete ticket"
            aria-label="Permanently delete ticket"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-red-100 hover:bg-red-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </div>
            <span className="text-[10px] font-bold text-red-700">Delete</span>
          </button>
        )}
        {emailErrorId === ticket.id && (
          <span className="text-xs text-red-600" title={emailErrorMessage || 'Email failed'}>
            Email err
          </span>
        )}
      </div>
    );
  };

  return (
    <>
      <AdminMobileCardList>
        {rows.length === 0 ? (
          <div className="rounded-xl border-2 border-orange-300 bg-orange-50 p-4 text-center text-orange-700 text-sm">
            No tickets found.
          </div>
        ) : (
          rows.map((ticket) => {
            const commentPreview = truncateComment(ticket.adminComments);
            return (
              <article key={ticket.id} className="rounded-xl border-2 border-indigo-200 bg-white shadow-sm p-4">
                <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-bold text-gray-900 break-words">
                      {ticket.firstName} {ticket.lastName}
                    </h3>
                    <p className="text-sm text-gray-500 break-all">{ticket.email}</p>
                    <p className="text-xs text-gray-400 mt-1">ID {ticket.id}</p>
                  </div>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold border shrink-0 ${statusBadgeClass(ticket.status)}`}
                  >
                    {ticket.status || '—'}
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-2 text-sm text-gray-700 mb-3">
                  <div>
                    <dt className="text-xs font-semibold text-indigo-800 uppercase">Qty</dt>
                    <dd>{ticket.quantity}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-indigo-800 uppercase">Total</dt>
                    <dd>{formatCurrency(ticket.finalAmount)}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs font-semibold text-indigo-800 uppercase">Date</dt>
                    <dd>{ticket.purchaseDate ? formatPurchaseDate(ticket.purchaseDate, timezone) || '—' : '—'}</dd>
                  </div>
                  {commentPreview ? (
                    <div className="col-span-2">
                      <dt className="text-xs font-semibold text-indigo-800 uppercase">Comments</dt>
                      <dd className="break-words">{commentPreview}</dd>
                    </div>
                  ) : null}
                </dl>
                {renderTicketActions(ticket)}
              </article>
            );
          })
        )}
        {markError && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600">{markError}</div>
        )}
      </AdminMobileCardList>

      <div className="hidden md:block w-full overflow-x-auto rounded-lg border border-gray-300">
        <table className="w-full min-w-0 table-fixed divide-y divide-gray-300">
          <thead className="bg-gray-50">
            <tr>
              <th className="w-16 px-3 py-2 text-left text-xs font-semibold text-gray-700 border-b border-r border-gray-300">ID</th>
              <th className="w-[18%] px-3 py-2 text-left text-xs font-semibold text-gray-700 border-b border-r border-gray-300">Name</th>
              <th className="w-[20%] px-3 py-2 text-left text-xs font-semibold text-gray-700 border-b border-r border-gray-300">Email</th>
              <th className="w-16 px-3 py-2 text-left text-xs font-semibold text-gray-700 border-b border-r border-gray-300">Qty</th>
              <th className="w-24 px-3 py-2 text-left text-xs font-semibold text-gray-700 border-b border-r border-gray-300">Total</th>
              <th className="w-[16%] px-3 py-2 text-left text-xs font-semibold text-gray-700 border-b border-r border-gray-300">Date</th>
              <th className="w-28 px-3 py-2 text-left text-xs font-semibold text-gray-700 border-b border-r border-gray-300">Status</th>
              <th className="w-[14%] px-3 py-2 text-left text-xs font-semibold text-gray-700 border-b border-r border-gray-300">Comments</th>
              <th className="w-52 px-3 py-2 text-left text-xs font-semibold text-gray-700 border-b border-gray-300">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-300 bg-white">
            {rows.length === 0 ? (
              <tr className="bg-blue-50 border-b border-gray-300">
                <td colSpan={9} className="text-center py-8 text-gray-500">
                  No tickets found.
                </td>
              </tr>
            ) : (
              rows.map((ticket, index) => {
                const commentPreview = truncateComment(ticket.adminComments);
                return (
                  <tr
                    key={ticket.id}
                    className={`${index % 2 === 0 ? 'bg-white' : 'bg-blue-50'} hover:bg-yellow-50 border-b border-gray-300`}
                  >
                    <td className="px-3 py-2 border-r border-gray-200 text-sm">{ticket.id}</td>
                    <td className="px-3 py-2 border-r border-gray-200 text-sm">
                      {ticket.firstName} {ticket.lastName}
                    </td>
                    <td className="px-3 py-2 border-r border-gray-200 text-sm break-all">{ticket.email}</td>
                    <td className="px-3 py-2 border-r border-gray-200 text-sm">{ticket.quantity}</td>
                    <td className="px-3 py-2 border-r border-gray-200 text-sm">
                      {formatCurrency(ticket.finalAmount)}
                    </td>
                    <td className="px-3 py-2 border-r border-gray-200 text-sm whitespace-nowrap">
                      {formatPurchaseDate(ticket.purchaseDate, timezone)}
                    </td>
                    <td className="px-3 py-2 border-r border-gray-200 text-sm font-medium">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold border ${statusBadgeClass(ticket.status)}`}
                      >
                        {ticket.status || '—'}
                      </span>
                    </td>
                    <td
                      className="px-3 py-2 border-r border-gray-200 text-xs text-gray-600 max-w-[9rem]"
                      title={ticket.adminComments || undefined}
                    >
                      {commentPreview ? (
                        <span className="block truncate whitespace-nowrap">{commentPreview}</span>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2">{renderTicketActions(ticket)}</td>
                  </tr>
                );
              })
            )}
            {markError && (
              <tr>
                <td colSpan={9} className="px-3 py-2 text-sm text-red-600">
                  {markError}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <RefundModal
        open={refundModalOpen || refundShowSuccess}
        onClose={handleRefundModalClose}
        onConfirm={handleRefundProcess}
        ticket={refundTicket}
        loading={refundLoading}
        error={refundError}
        selectedReason={refundSelectedReason}
        onSelectReason={(reason) => {
          setRefundSelectedReason(reason);
          setRefundLocalError(null);
        }}
        localError={refundLocalError}
        showSuccess={refundShowSuccess}
      />
      <TicketDetailsModal
        open={ticketDetailsModalOpen}
        onClose={() => {
          setTicketDetailsModalOpen(false);
          setSelectedTicket(null);
        }}
        transaction={selectedTicket}
      />
      <TicketEditModal
        open={editOpen}
        ticket={editTicket}
        onClose={() => {
          setEditOpen(false);
          setEditTicket(null);
        }}
        onSaved={() => router.refresh()}
      />
      <AlertDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          setDeleteOpen(open);
          if (!open) {
            setDeleteTicket(null);
            setDeleteError(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Permanently delete ticket?</AlertDialogTitle>
            <AlertDialogDescription>
              This hard-deletes ticket #{deleteTicket?.id} (
              {deleteTicket?.email || 'no email'}). This cannot be undone. Prefer CANCELLED status unless
              you are cleaning test or corrupt data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
              {deleteError}
            </div>
          )}
          <AlertDialogFooter className="flex flex-row gap-3 sm:gap-4">
            <AlertDialogCancel
              disabled={deleting}
              className="flex-1 flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700">Keep ticket</span>
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void handleDeleteConfirm();
              }}
              disabled={deleting}
              className="flex-1 flex-shrink-0 h-14 rounded-xl bg-red-100 hover:bg-red-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-red-200 flex items-center justify-center">
                {deleting ? (
                  <svg className="animate-spin w-6 h-6 text-red-600" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                ) : (
                  <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                )}
              </div>
              <span className="font-semibold text-red-700">{deleting ? 'Deleting…' : 'Delete forever'}</span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={revertOpen}
        onOpenChange={(open) => {
          if (!open && !reverting) {
            setRevertOpen(false);
            setRevertTicket(null);
            setRevertError(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revert ticket payment to pending?</AlertDialogTitle>
            <AlertDialogDescription>
              This changes ticket #{revertTicket?.id} ({revertTicket?.email || 'no email'}) back to{' '}
              <strong>PENDING</strong> and resets any linked manual payment request from RECEIVED back to
              REQUESTED. Any QR ticket email already sent cannot be unsent.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {(revertTicket?.checkInStatus || '').toUpperCase() === 'CHECKED_IN' && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <strong>Warning:</strong> This ticket is already marked as <strong>CHECKED_IN</strong>.
              Reverting its payment status will not undo check-in records.
            </div>
          )}
          {revertError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
              {revertError}
            </div>
          )}
          <AlertDialogFooter className="flex flex-row gap-3 sm:gap-4">
            <AlertDialogCancel
              disabled={reverting}
              className="flex-1 flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700">Keep completed</span>
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void handleRevertConfirm();
              }}
              disabled={reverting}
              className="flex-1 flex-shrink-0 h-14 rounded-xl bg-fuchsia-100 hover:bg-fuchsia-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-fuchsia-200 flex items-center justify-center">
                {reverting ? (
                  <svg className="animate-spin w-6 h-6 text-fuchsia-600" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                ) : (
                  <svg className="w-6 h-6 text-fuchsia-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3" />
                  </svg>
                )}
              </div>
              <span className="font-semibold text-fuchsia-700">
                {reverting ? 'Reverting…' : 'Revert to pending'}
              </span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
