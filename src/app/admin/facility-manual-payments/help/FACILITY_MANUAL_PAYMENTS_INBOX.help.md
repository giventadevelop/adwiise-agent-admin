# Facility manual payments inbox

Admin path: `/admin/facility-manual-payments` · Detail: `/admin/facility-manual-payments/[id]`  
Parent feature: Facility Rentals (`/admin/facilities`). Not the event Manual Payments screen (`/admin/manual-payments`).

## Purpose

Offline / Zelle / Venmo / cash / check **deposit** requests tied to facility spaces and bookings. Marking **Received** should confirm the linked booking when the backend supports it (typically `DEPOSIT_PENDING` → `CONFIRMED`).

## Setup first

1. On Facility Rentals → **Spaces**, set **Payment flow** to **Manual only** and Save.
2. Open **Configure methods** for that space; enable methods and fill payee / handle / instructions → Save.
3. Public requesters submit a booking, then use **View payment instructions** (not an in-form payment picker).
4. Requests appear here once `/api/facility-manual-payments` is deployed.

## Using this page

- Filters: Space, Status (Requested / Received / Voided / Cancelled), Search (name, email, handle).
- **Permalink to current filters** — right-click → open in new tab (deep link).
- Row actions: open detail, Mark Received, Void, Cancel.
- Back to Facility Rentals via the indigo back button.

## Backend not ready

If the list shows an amber message that facility manual payments are **not available yet**, the Rust API returned **404** for `/api/facility-manual-payments`. Deploy the contract in `src/app/admin/facilities/help/FACILITY_MANUAL_PAYMENTS_BACKEND.md`, then refresh. This is not a Next.js routing bug.

## Related

- Space methods: `/admin/facilities/spaces/[id]/manual-payment-methods`
- Export bookings Excel: `/admin/facilities/export` (max 365-day range)
- Operator guide: `src/app/admin/facilities/help/FACILITIES_RENTALS_OPERATOR.help.md`
