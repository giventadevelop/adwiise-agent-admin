# Facility Rentals — admin workflow guidelines

Source of truth copy for Admin Help Chat generation (`npm run help:guides`).
Public operator HTML (same content): `/documentation/facilities_management/FACILITIES_OPERATOR_CONSOLE_GUIDE.html`

Feature key: `facility-rentals` · Admin: `/admin/facilities` · Public: satellite `/facilities` or hub `/t/<tenantId>/facilities`

## What this module is

Native Adwiise hall / classroom / gym rental (Keyhall-class flow):

**request → admin approve/deny → Stripe deposit (if required) → confirmed**

Use Admin Home → **Facility Rentals** (cyan tile) → `/admin/facilities`.

## What this module is NOT

| Do not use | Why |
|------------|-----|
| **Calendly** | Facility Rentals is native. Do **not** integrate Calendly for halls. |
| **School site → Facilities tab** (`/admin/school`) | Brochure campus places only — not the rental booking engine. |
| **Profile appointments** (`profile_appointment`) | Personal Calendly-style 1:1 slots — different product. |
| Event ticket checkout | Tickets are for events; rentals use `/facilities`. |

## Page traversal

1. Admin Home (`/admin`) → open **Facility Rentals**
2. Console (`/admin/facilities`) — four tabs: **Booking inbox** | **Spaces** | **Rate plans** | **Blackouts** (+ **Refresh**)
3. Public requesters book at the tenant's own website `/facilities`, or at the hub link `/t/<tenantId>/facilities` (see "Where the public books")

## First-time setup order

1. **Spaces** — add each rentable room (name required, capacity, description). New spaces default **active** and **public**.
2. **Rate plans** — for each space: Hourly / Half day / Full day / Custom, amount, deposit, optional label → Save.
3. **Blackouts** — block holidays/maintenance (one space or All spaces).
4. Share the public booking link (satellite `https://<site>/facilities`, or the hub link shown on `/admin/facilities`), then process **Booking inbox**.

## Where the public books

There are two public booking pages. Both use the same shared booking form (`@adwiise/site-features/facility-rentals`) and both create `REQUESTED` bookings that land in this console's **Booking inbox**.

| Option | URL | When to use |
|--------|-----|-------------|
| (a) Satellite website | `https://<tenant-site>/facilities` | The tenant has its own website and Facility Rentals is switched on there. |
| (b) Hub-hosted link | `https://<hub-host>/t/<tenantId>/facilities` | The tenant has **no** website of its own. Example: `/t/kcnj_parsippany_8/facilities`. |

**Hub-hosted link (b):**

- Public, no sign-in. Shows only that tenant's **active + public** spaces and **active** rate plans; every backend call sends `X-Tenant-ID: <tenantId>` from the URL, never the hub's own tenant.
- **Copy it:** open `/admin/facilities`, pick one tenant in the admin bar (not "all tenants"). A **Public booking link** box appears above the tabs with **Copy link** and **Open**.
- **How a tenant is switched on (opt-in):** there is no settings flag yet. The link works when the tenant exists (has tenant settings), its public website is **not suspended**, and it has **at least one space that is active and public**. Make every space private or inactive to switch the link off. The box only shows when these hold.
- Optional platform allowlist: if the hub environment variable `HUB_FACILITY_RENTALS_TENANT_IDS` (comma-separated) is set, only those tenants get the hub link.
- Any other tenant ID (unknown, suspended, no public spaces, not allowlisted) answers **404 Not found**; it never books against another tenant.
- Staff still manage everything here at `/admin/facilities?tenant=<tenantId>`. The admin console is never public.

## Booking inbox

Lists requests newest first: requester, email, organization, space, start/end, quote, deposit, purpose, status.

| Status | Meaning | Admin action |
|--------|---------|--------------|
| `REQUESTED` | Waiting for review | **Approve** or **Deny** |
| `DEPOSIT_PENDING` | Approved; deposit owed | Wait for Stripe `FACILITY_DEPOSIT` webhook |
| `CONFIRMED` | Booked (paid or no deposit) | Informational; batch reminder before start |
| `DENIED` | Rejected | — |
| `CANCELLED` / `COMPLETED` | Lifecycle end | MVP informational |

- **Approve** + deposit &gt; 0 → `DEPOSIT_PENDING`
- **Approve** + deposit = 0 → `CONFIRMED`
- **Deny** → `DENIED`

Stripe PaymentIntent metadata scope: `FACILITY_DEPOSIT` (distinct from tickets/memberships). On `payment_intent.succeeded`, booking becomes `CONFIRMED`.

## Spaces tab

- Form: Name (required), Capacity, Description → **Save space** (slug from name).
- Cards show slug, capacity, public/private.
- **Delete** removes the space (confirm).
- Only **active + public** spaces appear on `/facilities`.

## Rate plans tab

- Select space, rate type (`HOURLY`, `HALF_DAY`, `FULL_DAY`, `CUSTOM`), amount, deposit, optional label → **Save rate plan**.
- Public form uses selected plan for quote + deposit. Currency defaults to **USD**.

## Blackouts tab

- One space or **All spaces**, start/end (datetime-local), optional reason → **Save blackout**.
- Server rejects requests that overlap a blackout or a conflicting booking.

## Public /facilities (and hub /t/<tenantId>/facilities)

1. Visitor opens `/facilities` on the tenant site, or the hub link `/t/<tenantId>/facilities` (browse without login).
2. Select a public active space.
3. Enter name, email, phone, organization, purpose, start/end, optional rate plan → submit.
4. Creates `REQUESTED`; success shows request id; admin reviews in Booking inbox.

## Daily / weekly ops

- **Daily:** clear `REQUESTED` (Approve/Deny); follow up stale `DEPOSIT_PENDING`.
- **Weekly:** review blackouts and rates; spot-check `/facilities` (or the hub link).

## Help inject (after editing this file or the UI)

```bash
npm run help:guides -- --only facility-rentals
node scripts/check-admin-help-coverage.mjs
npm run test:admin-help
```
