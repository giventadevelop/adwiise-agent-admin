# Manual Payments vs Tickets list — admin workflow guidelines

Source of truth copy for Admin Help Chat generation (`npm run help:guides`).
Public dialog HTML (same content): `/documentation/manual_payments_vs_tickets/MANUAL_PAYMENTS_VS_TICKETS_ADMIN_GUIDELINES.html`

## Why two pages?

Manual Payments and the event Tickets list are related but not the same. Keep both: one is for offline payment request operations; the other is for all sold tickets on an event (card and offline).

| Page | What it tracks | Statuses |
|------|----------------|----------|
| Manual Payments (`/admin/manual-payments`) | Offline payment requests (Cash App, Zelle, Venmo, cash, check, etc.) | REQUESTED → Mark Received → RECEIVED (also Cancel / Void) |
| Tickets list (`/admin/events/[id]/tickets/list`) | Ticket transactions (card + offline) | PENDING, COMPLETED, CANCELLED, REFUNDED |

Mark payment received on the tickets list sets the ticket to COMPLETED and also flips any linked manual payment to RECEIVED. You do not need a REQUESTED filter on the tickets page unless you want that label for clarity.

## Manual Payments — purpose and features

Use Manual Payments (`/admin/manual-payments`, detail at `/admin/manual-payments/[id]`) for offline request ops for events in this tenant.

- Filter by event, date range, status, and payment method
- See payment handle / instructions and requester contact info
- Mark Received, Cancel, or Void a request
- View proof of payment when uploaded
- Open payment detail
- Run batch summary jobs for offline payments when available

### Manual payment statuses

1. REQUESTED — buyer submitted an offline payment request; waiting for funds
2. RECEIVED — admin confirmed money arrived (tickets are issued / completed)
3. Cancel / Void — request stopped; use reason fields when prompted

## Tickets list — purpose and features

Use the event Tickets Sold page for all ticket transactions for one event: refunds, walk-ins, per-row email with QR, bulk QR email, and related ops.

- Search and filter ticket rows (status, buyer, etc.)
- Mark payment received for pending offline / manual-like tickets (the green **Paid** button on the row; it only shows while the ticket is pending, and disappears once the ticket is COMPLETED)
- Per-row Send tickets and QR code (or resend payment request)
- Bulk QR email — queue a batch job that emails QR codes to all COMPLETED ticket holders for this event
- Stripe batch refund options when applicable
- Add sold / walk-in tickets and export

### Ticket transaction statuses

- PENDING — not fully paid / not issued yet (includes awaiting offline payment)
- COMPLETED — paid and ticket issued (eligible for QR email)
- CANCELLED — cancelled
- REFUNDED — refunded

### Bulk QR email

On the tickets list, open Bulk QR Email and trigger the job. It emails QR codes only to COMPLETED tickets for that event (skips PENDING, CANCELLED, and REFUNDED). The job runs asynchronously in the batch-jobs service; you get a job ID when it starts. Per-row send remains available for one buyer at a time.

**Branding template (optional):** Before sending, choose an active EVENT_PROMOTION template for this event, or **Use event/tenant branding (no template)**. When a template is selected, it supplies only header image, footer HTML, subject, and from-email. The built-in QR codes and ticket table body stay the same (branding wrap — the template body HTML is not used for ticket mail). Newest active template is pre-selected when one exists. If none exist, create an EVENT_PROMOTION under Promotion Emails (`/admin/promotion-emails`) for this event, then return. Template choice is at send time only — no database column stores a default. Invalid template IDs fall back to event/tenant branding; send still succeeds.

Do not use Manual Payments for bulk QR blast. Bulk QR email lives on the event tickets list only. Manual Payments remains the place for offline method, handle, proof, and request lifecycle.

## When to use which

- Need method / handle / proof / REQUESTED queue? → Manual Payments
- Need all sold tickets, refunds, walk-ins, QR email? → Tickets list for that event
- Confirm offline money arrived from either place? → Mark Received (updates both sides when linked)

## Ticket purchase with manual / offline payment (admin view)

When an event allows Manual Only or Hybrid payment, buyers can choose an offline method instead of the card form. That creates a manual payment request (REQUESTED) and usually a ticket transaction that stays PENDING until funds are confirmed.

Admin workflow after a ticket purchase via manual payment:

1. Find the request on Manual Payments (filter by event / REQUESTED) or find the PENDING ticket on the event Tickets list.
2. Verify the buyer used the shown handle / instructions; check proof of payment if uploaded.
3. Mark Received (from Manual Payments or Mark payment received on Tickets list). Linked records move to RECEIVED / COMPLETED.
4. For COMPLETED holders who need QR codes: use per-row Send tickets and QR code, or Bulk QR Email on the Tickets list (not on Manual Payments).
