"use client";
import React, { useState, useRef, useEffect } from 'react';
import ReactDOM from 'react-dom';
import type { EventTicketTransactionDTO } from '@/types';
import { FaEnvelope, FaMoneyBillWave, FaCheckCircle, FaTimes, FaChevronDown, FaPaperPlane, FaTicketAlt } from 'react-icons/fa';
import { refundTicketTransactionServer } from './ApiServerActions';
import { Modal } from '@/components/Modal';
import TicketDetailsModal from './TicketDetailsModal';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';

function TicketDetailsTooltip({ ticket, anchorRect, onClose }: { ticket: EventTicketTransactionDTO, anchorRect: DOMRect | null, onClose: () => void }) {
  if (!anchorRect) return null;
  if (typeof window === 'undefined' || !document.body) return null;
  const tooltipWidth = 420;
  const spacing = 12;
  let top = anchorRect.top;
  let left = anchorRect.right + spacing;
  const estimatedHeight = 300;
  if (top + estimatedHeight > window.innerHeight) {
    top = window.innerHeight - estimatedHeight - spacing;
  }
  if (top < spacing) {
    top = spacing;
  }
  if (left + tooltipWidth > window.innerWidth) {
    left = window.innerWidth - tooltipWidth - spacing;
  }
  const style: React.CSSProperties = {
    position: 'fixed',
    top,
    left,
    zIndex: 9999,
    background: 'white',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: '#cbd5e1',
    borderRadius: 8,
    boxShadow: '0 4px 24px rgba(0,0,0,0.15)',
    padding: 16,
    width: tooltipWidth,
    fontSize: 14,
    maxHeight: 400,
    overflowY: 'auto',
    transition: 'opacity 0.1s ease-in-out',
  };
  const entries = Object.entries(ticket);
  return ReactDOM.createPortal(
    <div style={style} tabIndex={-1} className="admin-tooltip">
      <div className="sticky top-0 right-0 z-10 bg-white flex justify-end">
        <button
          onClick={onClose}
          className="w-10 h-10 text-2xl bg-red-500 hover:bg-red-600 text-white rounded-full shadow-lg flex items-center justify-center transition-all"
          aria-label="Close tooltip"
        >
          &times;
        </button>
      </div>
      <table className="admin-tooltip-table">
        <tbody>
          {entries.map(([key, value]) => (
            <tr key={key}>
              <th>{key}</th>
              <td>{value === null || value === undefined || value === '' ? <span className="text-gray-400 italic">(empty)</span> : String(value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>,
    document.body
  );
}

const REFUND_REASONS = [
  'Duplicate purchase',
  'Customer request',
  'Event canceled',
  'Payment error',
  'Other',
];

function RefundModal({
  open,
  onClose,
  onConfirm,
  ticket,
  loading,
  error,
  success,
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
  success: boolean;
  selectedReason: string;
  onSelectReason: (reason: string) => void;
  localError: string | null;
  showSuccess: boolean;
}) {
  if (!open) return null;
  return (
    <Modal open={open} onClose={onClose} title={undefined}>
      <div className="relative p-6 text-center">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-10 h-10 text-2xl bg-red-500 hover:bg-red-600 text-white rounded-full shadow-lg flex items-center justify-center transition-all"
          aria-label="Close dialog"
        >
          &times;
        </button>
        {showSuccess ? (
          <>
            <h2 className="text-xl font-bold mb-2">Refund Ticket Transaction</h2>
            <div className="flex flex-col items-center gap-2 text-green-600 font-semibold mb-4">
              <FaCheckCircle className="text-2xl" /> Refund complete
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
                onChange={e => onSelectReason(e.target.value)}
                disabled={loading || success}
              >
                <option value="" disabled>Select a reason</option>
                {REFUND_REASONS.map((reason) => (
                  <option key={reason} value={reason}>{reason}</option>
                ))}
              </select>
              {localError && <div className="text-red-500 text-sm mt-2">{localError}</div>}
            </div>
            {error && <div className="text-red-500 mb-2">{error}</div>}
            <div className="mt-6 flex justify-center gap-4">
              <button
                onClick={onClose}
                className="bg-teal-100 hover:bg-teal-200 text-teal-800 px-4 py-2 rounded-md flex items-center gap-2 cursor-pointer"
                disabled={loading || success}
              >
                <FaTimes /> Cancel
              </button>
              <button
                onClick={onConfirm}
                className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-md flex items-center gap-2 text-lg font-semibold cursor-pointer"
                disabled={loading || success}
              >
                <FaMoneyBillWave /> {loading ? 'Processing…' : 'Process Refund'}
              </button>
            </div>
          </>
        ) : null}
      </div>
    </Modal>
  );
}

export default function TicketTableClient({ rows }: { rows: EventTicketTransactionDTO[] }) {
  const [popoverTicket, setPopoverTicket] = useState<EventTicketTransactionDTO | null>(null);
  const [popoverAnchor, setPopoverAnchor] = useState<DOMRect | null>(null);
  const [sendingEmailId, setSendingEmailId] = useState<number | null>(null);
  const [emailSentId, setEmailSentId] = useState<number | null>(null);
  const [emailErrorId, setEmailErrorId] = useState<number | null>(null);
  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [refundTicket, setRefundTicket] = useState<EventTicketTransactionDTO | null>(null);
  const [refundLoading, setRefundLoading] = useState(false);
  const [refundError, setRefundError] = useState<string | null>(null);
  const [refundSuccessId, setRefundSuccessId] = useState<number | null>(null);
  const [refundSelectedReason, setRefundSelectedReason] = useState('');
  const [refundShowSuccess, setRefundShowSuccess] = useState(false);
  const [refundLocalError, setRefundLocalError] = useState<string | null>(null);

  // Ticket details modal state
  const [ticketDetailsModalOpen, setTicketDetailsModalOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<EventTicketTransactionDTO | null>(null);

  const handleMouseEnter = (ticket: EventTicketTransactionDTO, e: React.MouseEvent) => {
    setPopoverTicket(ticket);
    setPopoverAnchor((e.currentTarget as HTMLElement).getBoundingClientRect());
  };
  const handleClose = () => setPopoverTicket(null);

  async function handleSendEmail(ticket: EventTicketTransactionDTO) {
    setSendingEmailId(ticket.id || null);
    setEmailSentId(null);
    setEmailErrorId(null);
    try {
      // Get the current domain for email context
      const emailHostUrlPrefix = window.location.origin;

      const res = await fetch(`/api/proxy/events/${ticket.eventId}/transactions/${ticket.id}/send-ticket-email?to=${encodeURIComponent(ticket.email ?? '')}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-email-host-url-prefix': emailHostUrlPrefix
          },
        });
      if (res.ok) {
        setEmailSentId(ticket.id || null);
      } else {
        setEmailErrorId(ticket.id || null);
      }
    } catch (err) {
      setEmailErrorId(ticket.id || null);
    } finally {
      setSendingEmailId(null);
    }
  }

  const handleRefundModalClose = () => {
    setRefundModalOpen(false);
    setRefundTicket(null);
    setRefundError(null);
    setRefundSelectedReason('');
    setRefundShowSuccess(false);
    setRefundLocalError(null);
    setRefundSuccessId(null);
  };

  const handleRefundSelectReason = (reason: string) => {
    setRefundSelectedReason(reason);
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
        setRefundShowSuccess(false);
        setRefundModalOpen(false);
        setRefundTicket(null);
        setRefundSelectedReason('');
        setRefundSuccessId(null);
        if (typeof window !== 'undefined') window.location.reload();
      }, 1500);
    } catch (err: any) {
      setRefundError(err.message || 'Refund failed');
      setRefundShowSuccess(false);
    } finally {
      setRefundLoading(false);
    }
  };

  const handleTicketDetails = (ticket: EventTicketTransactionDTO) => {
    setSelectedTicket(ticket);
    setTicketDetailsModalOpen(true);
  };

  const handleTicketDetailsClose = () => {
    setTicketDetailsModalOpen(false);
    setSelectedTicket(null);
  };

  const renderRowActions = (ticket: EventTicketTransactionDTO) => (
    <div className="flex flex-col gap-1 mt-1">
      <div className="flex items-center gap-2 flex-wrap">
        <button
          className="bg-blue-500 hover:bg-blue-600 text-white px-2 py-1 rounded flex items-center gap-1 text-xs font-semibold min-h-11"
          onClick={() => handleSendEmail(ticket)}
          disabled={sendingEmailId === ticket.id}
          type="button"
        >
          <FaPaperPlane className="animate-send-email" />
          Resend Email
        </button>
        {sendingEmailId === (typeof ticket.id === 'number' ? ticket.id : -1) && <span className="ml-1 text-xs text-gray-400">Sending...</span>}
        {emailSentId === (typeof ticket.id === 'number' ? ticket.id : -1) && <span className="ml-1 text-xs text-green-600">Sent!</span>}
        {emailErrorId === (typeof ticket.id === 'number' ? ticket.id : -1) && <span className="ml-1 text-xs text-red-600">Error</span>}
      </div>
      {ticket.status === 'REFUNDED' ? (
        <button
          className="bg-gray-200 border border-blue-500 text-blue-600 px-3 py-1.5 rounded-lg font-semibold cursor-not-allowed w-full mt-2 shadow-sm flex flex-row items-center justify-start gap-2 text-base min-h-11"
          disabled
          type="button"
        >
          <FaCheckCircle className="text-green-500" /> Refunded
        </button>
      ) : (
        <button
          className="bg-gray-100 border border-blue-500 text-blue-600 hover:bg-blue-50 px-3 py-1.5 rounded-lg flex items-center gap-2 font-semibold w-full mt-2 transition-all shadow-sm min-h-11"
          onClick={() => { setRefundTicket(ticket); setRefundModalOpen(true); setRefundError(null); }}
          type="button"
        >
          <FaMoneyBillWave className="text-base" /> Refund
        </button>
      )}
      <button
        className="bg-teal-100 border border-teal-500 text-teal-600 hover:bg-teal-50 px-3 py-1.5 rounded-lg flex items-center gap-2 font-semibold w-full mt-2 transition-all shadow-sm min-h-11"
        onClick={() => handleTicketDetails(ticket)}
        type="button"
      >
        <FaTicketAlt className="text-base" /> Ticket
      </button>
    </div>
  );

  return (
    <>
      <AdminMobileCardList>
        {rows.length === 0 ? (
          <div className="rounded-xl border-2 border-orange-300 bg-orange-50 p-4 text-center text-orange-700 text-sm">
            No tickets found.
          </div>
        ) : (
          rows.map((ticket) => (
            <article key={ticket.id} className="rounded-xl border-2 border-indigo-200 bg-white shadow-sm p-4">
              <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-bold text-gray-900 break-words">
                    {ticket.firstName} {ticket.lastName}
                  </h3>
                  <p className="text-sm text-gray-500 break-all">{ticket.email}</p>
                  <p className="text-xs text-gray-400">ID {ticket.id}</p>
                </div>
                <span className="text-sm font-semibold text-gray-700 shrink-0">{ticket.status}</span>
              </div>
              <dl className="grid grid-cols-2 gap-2 text-sm text-gray-700 mb-2">
                <div>
                  <dt className="text-xs font-semibold text-indigo-800 uppercase">Qty</dt>
                  <dd>{ticket.quantity}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-indigo-800 uppercase">Total</dt>
                  <dd>${Number(ticket.finalAmount || 0).toFixed(2)}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-xs font-semibold text-indigo-800 uppercase">Date</dt>
                  <dd>{ticket.purchaseDate ? new Date(ticket.purchaseDate).toLocaleString() : '—'}</dd>
                </div>
              </dl>
              {renderRowActions(ticket)}
            </article>
          ))
        )}
      </AdminMobileCardList>

      <div className="hidden md:block overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-300 border border-gray-300">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700 border-b border-r border-gray-300">ID</th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700 border-b border-r border-gray-300">Name</th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700 border-b border-r border-gray-300">Email</th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700 border-b border-r border-gray-300">Quantity</th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700 border-b border-r border-gray-300">Total</th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700 border-b border-r border-gray-300">Date</th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700 border-b border-gray-300">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-300 bg-white">
            {rows.length === 0 ? (
              <tr className="bg-blue-50 border-b border-gray-300">
                <td colSpan={7} className="text-center py-8 text-gray-500">No tickets found.</td>
              </tr>
            ) : (
              rows.map((ticket, index) => (
                <tr key={ticket.id} className={`${index % 2 === 0 ? 'bg-white' : 'bg-blue-50'} hover:bg-yellow-100 border-b border-gray-300`}>
                  <td className="px-4 py-2 border-r border-gray-200" onMouseEnter={e => handleMouseEnter(ticket, e)}>{ticket.id}</td>
                  <td className="px-4 py-2 border-r border-gray-200" onMouseEnter={e => handleMouseEnter(ticket, e)}>{ticket.firstName} {ticket.lastName}</td>
                  <td className="px-4 py-2 border-r border-gray-200">
                    <div>{ticket.email}</div>
                    {renderRowActions(ticket)}
                  </td>
                  <td className="px-4 py-2 border-r border-gray-200">{ticket.quantity}</td>
                  <td className="px-4 py-2 border-r border-gray-200">${ticket.finalAmount?.toFixed(2)}</td>
                  <td className="px-4 py-2 border-r border-gray-200">{ticket.purchaseDate ? new Date(ticket.purchaseDate).toLocaleString() : ''}</td>
                  <td className="px-4 py-2">{ticket.status}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {popoverTicket && (
        <TicketDetailsTooltip
          ticket={popoverTicket}
          anchorRect={popoverAnchor}
          onClose={handleClose}
        />
      )}
      <RefundModal
        open={refundModalOpen || refundShowSuccess}
        onClose={handleRefundModalClose}
        onConfirm={handleRefundProcess}
        ticket={refundTicket}
        loading={refundLoading}
        error={refundError}
        success={refundShowSuccess}
        selectedReason={refundSelectedReason}
        onSelectReason={handleRefundSelectReason}
        localError={refundLocalError}
        showSuccess={refundShowSuccess}
      />
      <TicketDetailsModal
        open={ticketDetailsModalOpen}
        onClose={handleTicketDetailsClose}
        transaction={selectedTicket}
      />
    </>
  );
}