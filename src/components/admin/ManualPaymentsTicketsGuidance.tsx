'use client';

import AdminHelpDialog from '@/components/admin/AdminHelpDialog';

const DOCUMENTATION_URL =
  '/documentation/manual_payments_vs_tickets/MANUAL_PAYMENTS_VS_TICKETS_ADMIN_GUIDELINES.html';

export interface ManualPaymentsTicketsGuidanceProps {
  showHelp?: boolean;
  className?: string;
  /** Optional dialog title override for context (same HTML guide). */
  title?: string;
  ariaLabel?: string;
}

/**
 * Shared ? help for Manual Payments and event Tickets list —
 * explains why both pages exist, statuses, Mark Received linkage, and bulk QR email.
 */
export default function ManualPaymentsTicketsGuidance({
  showHelp = true,
  className = '',
  title = 'Manual payments vs tickets list',
  ariaLabel = 'Help: Manual payments vs tickets list, statuses, and QR email',
}: ManualPaymentsTicketsGuidanceProps) {
  if (!showHelp) return null;

  return (
    <div className={className}>
      <AdminHelpDialog
        title={title}
        ariaLabel={ariaLabel}
        documentationUrl={DOCUMENTATION_URL}
        accent="blue"
      />
    </div>
  );
}
