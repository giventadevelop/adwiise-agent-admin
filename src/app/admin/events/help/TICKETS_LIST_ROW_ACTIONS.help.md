# Event Tickets list — row action icons

Page: `/admin/events/[id]/tickets/list` (Manage Tickets / Tickets Sold for one event).

Each ticket row has a set of action icons. Some icons appear on every row; others appear only when they apply to that ticket, so two rows on the same page can show different icons. A missing icon is by design, not a bug.

## Icons on every row

- **View** (tooltip "View ticket") — opens the ticket details (buyer, ticket types, amounts, status, payment info). Read-only.
- **Edit** (tooltip "Edit ticket") — edit buyer first/last name, email, phone, Status (PENDING, COMPLETED, CANCELLED, REFUNDED, TEST_DATA, DISPUTE), Payment Method, payment reference and internal admin comments. Changing Status here is a manual override; for a normal offline payment use **Paid** instead, because Paid also updates the linked manual payment.
- **Check-in** (tooltip "Open check-in") — opens this ticket's check-in page (`/admin/qrcode-scan/tickets/events/<eventId>/transactions/<ticketId>`), the same page the QR code leads to, so staff can check the buyer in at the door without scanning.
- **Copy link** (tooltip "Copy check-in link") — copies the full URL of that check-in page to the clipboard. The label changes to "Copied" for about two seconds.
- **Email** — the email it sends depends on the ticket status:
  - COMPLETED / CONFIRMED / PAID tickets: tooltip "Send tickets and QR code" — emails the buyer their tickets with QR code.
  - Any other status (for example PENDING): tooltip "Resend payment request" — re-sends the payment request / pay-to instructions so the buyer can pay.
  - The label shows "Sent" after success, or "Email err" if it failed (hover for the reason).

## Icons that only appear on some rows

- **Paid** (tooltip "Mark payment received") — an action, not a status label. It marks a pending ticket as paid.
  - Shown only when BOTH are true:
    1. The ticket status is pending-like: PENDING, PENDING_PAYMENT, REQUESTED, AWAITING_PAYMENT, INITIATED, or any status containing PENDING. Never for TEST_DATA or DISPUTE.
    2. The ticket is a manual / offline payment (Zelle, Venmo, cash, check, other manual): it has no Stripe payment, and its reference starts with MANUAL-, TKTN or ADMIN-MANUAL, or its payment method is manual/cash/check/Zelle/Venmo, or the event's payment flow is Manual only (or Hybrid with manual payments enabled).
  - Pressing it sets the ticket to COMPLETED and also moves any linked manual payment request from REQUESTED to RECEIVED (the same as Mark Received on the Manual Payments page).
  - After that the row is COMPLETED, so the Paid button disappears, and the Email icon switches to "Send tickets and QR code". Press Email (or use Bulk QR Email) if the buyer still needs their QR code.
  - Why one buyer has Paid and another does not: the ticket without the button is already COMPLETED (nothing left to mark), or it was paid by card through Stripe, or it is CANCELLED / REFUNDED / TEST_DATA / DISPUTE.
  - Card (Stripe) tickets never show Paid: Stripe confirms those payments automatically.
- **Refund** (tooltip "Refund (Stripe)") — only on tickets paid by card through Stripe that are not already refunded. Opens a refund dialog where you pick a reason, then refunds the card payment. Offline (manual) payments cannot be refunded here; return that money outside the system and set the status with Edit.
- **Refunded** (grey text, not a button) — shown instead of Refund once a ticket is REFUNDED.
- **Delete** (tooltip "Permanently delete ticket") — platform super admins only; organization admins never see it. Deletes the ticket row permanently and cannot be undone. Prefer setting the status to CANCELLED with Edit unless the row is junk or test data.

## Quick answers

- "The Paid button is missing on my ticket" → the ticket is already COMPLETED, was paid by card, or is not a pending manual payment. Nothing is wrong.
- "How do I confirm a Zelle / cash / check payment?" → find the PENDING ticket (Status filter PENDING), press **Paid**. Or use Mark Received on Manual Payments; either one updates both records.
- "How do I send the QR code again?" → press **Email** on a COMPLETED row (tooltip "Send tickets and QR code"), or Bulk QR Email for all COMPLETED tickets on the event.
- "How does staff check someone in without scanning?" → **Check-in** opens the check-in page; **Copy link** copies it to share.
