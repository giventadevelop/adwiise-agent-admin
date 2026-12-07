# Facility Rentals — admin workflow guidelines

Source of truth copy for Admin Help Chat generation (`npm run help:guides`).
Public operator HTML (same content): `/documentation/facilities_management/FACILITIES_OPERATOR_CONSOLE_GUIDE.html`

Feature key: `facility-rentals` · Admin: `/admin/facilities` · Public: satellite `/facilities` or hub `/t/<tenantId>/facilities`

## What this module is

Native Adwiise hall / classroom / gym rental (Keyhall-class flow):

**request → admin approve/deny → deposit (manual offline or Stripe later) → confirmed**

Use Admin Home → **Facility Rentals** (cyan tile) → `/admin/facilities`.

Related screens:

- **Calendar** tab on the console (space availability + bookings).
- **Export Excel** at `/admin/facilities/export` (custom range max **365 days**). Booking inbox has an **Export Excel** link (right-click → open in new tab).
- **Facility manual payments** inbox at `/admin/facility-manual-payments` (Mark Received confirms the linked booking when the API is live).
- Space **payment flow** + **Configure Payment Methods** at `/admin/facilities/spaces/[id]/manual-payment-methods`.
- Space **Email header image** (optional branding for facility emails and the public/hub booking page hero).

Backend API/schema contract (not day-to-day UI copy): `help/FACILITY_MANUAL_PAYMENTS_BACKEND.md`. Until those routes are deployed, the MP inbox and methods pages may show “not available yet” (HTTP 404).

## What this module is NOT

| Do not use | Why |
|------------|-----|
| **Calendly** | Facility Rentals is native. Do **not** integrate Calendly for halls. |
| **School site → Facilities tab** (`/admin/school`) | Brochure campus places only — not the rental booking engine. |
| **Profile appointments** (`profile_appointment`) | Personal Calendly-style 1:1 slots — different product. |
| Event ticket checkout / event Manual Payments | Tickets and `/admin/manual-payments` are for **events**; hall deposits use Facility Rentals + `/admin/facility-manual-payments`. |

## Page traversal

1. Admin Home (`/admin`) → open **Facility Rentals**
2. Console (`/admin/facilities`) — tabs: **Booking inbox** | **Spaces** | **Rate plans** | **Blackouts** | **Calendar** (+ **Refresh**)
3. Export: `/admin/facilities/export` (or Export Excel from the inbox / calendar form group)
4. Manual payments: `/admin/facility-manual-payments` (and space methods under Spaces)
5. Public requesters book at the tenant website `/facilities`, or hub `/t/<tenantId>/facilities`

## First-time setup order

1. **Spaces** — name (required), capacity, description, optional **address**, optional **Email header image**; set **Payment flow** (`OFF` or **Manual only**; Stripe modes reserved for later). New spaces default **active** and **public**.
2. If Manual only (or Hybrid): **Configure Payment Methods** → enable Zelle / Venmo / Cash App / cash / check / other with payee + handle + instructions → Save.
3. **Rate plans** — Hourly / Half day / Full day / Custom, amount, deposit, optional label → Save.
4. **Blackouts** — block holidays/maintenance.
5. Share the public booking link, then process **Booking inbox** (or use **Create booking** for walk-in / phone requests). Use **Calendar** and **Export Excel** as needed.

## Where the public books

There are two public booking pages. Both use the same shared booking form (`@adwiise/site-features/facility-rentals`) and both create `REQUESTED` bookings that land in this console's **Booking inbox**.

| Option | URL | When to use |
|--------|-----|-------------|
| (a) Satellite website | `https://<tenant-site>/facilities` | The tenant has its own website and Facility Rentals is switched on there. |
| (b) Hub-hosted link | `https://<hub-host>/t/<tenantId>/facilities` | The tenant has **no** website of its own. Example: `/t/kcnj_parsippany_8/facilities`. |

**Hub-hosted link (b):**

- Public, no sign-in. Shows only that tenant's **active + public** spaces and **active** rate plans; every backend call sends `X-Tenant-ID: <tenantId>` from the URL, never the hub's own tenant.
- **Copy it:** open `/admin/facilities`, pick one tenant in the admin bar (not "all tenants"). A **Public booking link** box appears above the tabs with **Copy link** and **Open**.
- **On by default:** every tenant ID gets its hub link as soon as it has **at least one space that is active and public** (new spaces are both by default), as long as the tenant exists (has tenant settings) and its public website is **not suspended**. No switch is needed: the super admin **Facility Rentals** switch in Tenant Settings only controls the tenant's own website `/facilities` page and menu link. Make every space private or inactive to take the hub link down. The box only shows when these hold. Until the tenant has an active public space, a blue **Public booking link not available yet** notice sits in its place and says the link will be available once at least one space is created; the link replaces it automatically (no reload needed) after you add one.
- Any other tenant ID (unknown, suspended, no public spaces) answers **404 Not found**; it never books against another tenant.
- Staff still manage everything here at `/admin/facilities?tenant=<tenantId>`. The admin console is never public.

## Booking inbox

Lists requests newest first: requester, email, organization, space, start/end, quote, deposit, purpose, status.

**Create booking** (emerald button above the inbox): opens a form to create a `REQUESTED` booking **on behalf of a customer** (phone / walk-in / staff-assisted). Choose an **active** space (public or private), rate plan, customer name/email, optional phone/org/purpose, start/end (with availability calendar), and optional deposit **manual payment method** when the space is Manual only / Hybrid. Quotes are calculated on the server (same rules as the public form). If a manual method is selected, a facility manual-payment request is created and the service emails the requester payment instructions (do not expect a separate “resend” from the admin UI). After save, the new row appears in the inbox like any public request.

Friendly status labels in edit/calendar modals (stored enum unchanged):

| Label shown | Stored status |
|-------------|----------------|
| Requested | `REQUESTED` |
| Approved | `APPROVED` |
| Denied | `DENIED` |
| Deposit pending | `DEPOSIT_PENDING` |
| **Deposit received** | `CONFIRMED` |
| **Payment received / Completed** | `COMPLETED` |
| Cancelled | `CANCELLED` |

| Status | Meaning | Admin action |
|--------|---------|--------------|
| `REQUESTED` | Waiting for review | **Approve** or **Deny** |
| `DEPOSIT_PENDING` | Approved; deposit owed | Manual-only: requester pays offline → Mark **Received** in facility MP inbox. Stripe `FACILITY_DEPOSIT` later |
| `CONFIRMED` | Deposit received / booked | Informational; batch reminder before start |
| `DENIED` | Rejected | — |
| `CANCELLED` / `COMPLETED` | Lifecycle end | MVP informational |

- **Approve** + deposit &gt; 0 → `DEPOSIT_PENDING`
- **Approve** + deposit = 0 → `CONFIRMED`
- **Deny** → `DENIED`

Stripe PaymentIntent metadata scope: `FACILITY_DEPOSIT` (distinct from tickets/memberships). Reserved until space payment flow is Stripe-only/Hybrid Stripe path. On `payment_intent.succeeded`, booking becomes `CONFIRMED`.

Inbox also links to **Export Excel** and **Manual payments**.

## Spaces tab

- Form: Name (required), Capacity, Description, Address, **Payment flow** (`OFF` / `MANUAL_ONLY`; Stripe options reserved), optional **Email header image** → **Save space** (slug from name).
- **Email header image:** upload or paste a URL on the space. Used as the branding banner on facility transactional emails (with the tenant footer when configured) and as the hero image on the public/hub booking page and confirmation view (falls back to the first gallery image if unset).
- When payment flow is Manual only (or Hybrid), use **Configure Payment Methods**.
- List rows show View / Edit / Delete; **Configure Payment Methods** appears when manual is on.
- Only **active + public** spaces appear on `/facilities`. Private active spaces can still be chosen in admin **Create booking**.

## Manual payment methods (per space)

Path: `/admin/facilities/spaces/[id]/manual-payment-methods`

- Button label in the console: **Configure Payment Methods**.
- Mirror of event manual methods: enable types, payee name, handle, instructions, display order → Save.
- Requesters see only enabled methods on the public manual-checkout page after a booking request (not as a picker on the booking form itself).
- If the methods API returns 404, the page explains the backend is not deployed yet (see `FACILITY_MANUAL_PAYMENTS_BACKEND.md`).

## Facility manual payments inbox

Path: `/admin/facility-manual-payments` (detail: `/admin/facility-manual-payments/[id]`)

- Filter by space, status, search; deep-linkable permalink (right-click → new tab).
- Mark **Received** / Void / Cancel. Marking Received should confirm the linked booking (`DEPOSIT_PENDING` → `CONFIRMED`) when the API supports it.
- If `/api/facility-manual-payments` is missing, the UI shows an amber “not available yet” message instead of raw JSON.

## Export Excel

Path: `/admin/facilities/export`

- Period: month, calendar year, FY Apr–Mar, or **custom start–end**.
- **Constraint:** custom range span ≤ **365 days** (rejected in UI and server).
- Optional filters: space, status.
- Calendar tab: **Export this calendar** form group (start/end defaulting to visible month) with a Link to the export page (prefilled) plus same-page Download for the selected space.

## Calendar tab

- Pick a space → month grid of blackouts vs bookings; inspect booking details; friendly status labels when editing status.
- Compact export controls for the current space’s date range (max 1 year).

## Rate plans tab

- Select space, rate type (`HOURLY`, `HALF_DAY`, `FULL_DAY`, `CUSTOM`), amount, deposit, optional label → **Save rate plan**.
- Public form uses selected plan for quote + deposit. Currency defaults to **USD**.

## Blackouts tab

- Availability calendar also appears here and on Booking inbox.
- Public hub page `/t/<tenantId>/facilities` shows the same calendar (booking titles stay private).
- One space or **All spaces**, start/end (datetime-local), optional reason → **Save blackout**.
- Server rejects requests that overlap a blackout or a conflicting booking.

## Public booking + payment instructions

1. Visitor opens `/facilities` or hub `/t/<tenantId>/facilities` (no login). The page shows the space **Email header image** (or gallery fallback) as a banner when set, and highlights the space address.
2. Select a public active space; enter details → submit → creates `REQUESTED`.
3. There is **no** manual-payment option on the booking form itself (except when the hub form collects a method for Manual only / Hybrid spaces at submit time, which creates the facility MP request immediately).
4. After success, the confirmation view keeps the space header banner. If payment instructions are still needed, **View payment instructions** → `/facilities/manual-checkout?spaceId=…&bookingId=…` (hub: `/t/<tenantId>/facilities/manual-checkout?…`).
5. Admin reviews in Booking inbox; offline deposits appear in the facility MP inbox when the API is live.
6. **Emails on hub submit with a manual method:** expect **two** different messages — (1) staff CONTACT “REQUESTED” booking notice, (2) requester facility deposit / MP confirmation from the service. The Next.js app does **not** resend the MP email after create.

## Daily / weekly ops

- **Daily:** clear `REQUESTED` (Approve/Deny); follow up stale `DEPOSIT_PENDING` (manual inbox or Stripe later).
- **Weekly:** review blackouts and rates; spot-check `/facilities` (or the hub link); export Excel for reports as needed.

## Help inject (after editing this file or the UI)

```bash
node scripts/check-admin-help-coverage.mjs
npm run help:guides -- --only facility-rentals --force
# if a second generated group appears for the inbox:
npm run help:guides -- --only facility-rentals--facility-manual-payments --force
npm run test:admin-help
```
