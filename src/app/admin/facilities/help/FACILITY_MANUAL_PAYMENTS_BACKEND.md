# Facility manual payments — backend contract

Implemented in **adwiise-agent-service** (Java/Spring) + Liquibase `20261206010000_facility_manual_payments` and database migration of the same name. Admin/public UI calls these via service JWT.

## Space fields (`facility_spaces` / `FacilitySpaceDTO`)

| Field | Type | Notes |
|-------|------|--------|
| `paymentFlowMode` | `OFF` \| `MANUAL_ONLY` \| `STRIPE_ONLY` \| `HYBRID` | Default `OFF`. |
| `manualPaymentEnabled` | boolean | Convenience; treat as on when mode is `MANUAL_ONLY` or `HYBRID`. |

## Table `facility_manual_payment_method`

Mirror of `event_manual_payment_method`:

- `facilitySpaceId`, `paymentMethodType`, `isEnabled`, `displayOrder`
- `payeeName`, `paymentHandle`, `instructions`, `tenantId`
- timestamps

### Endpoints

- `GET /api/facility-manual-payment-methods/space/{spaceId}` — all rows for admin
- `PUT /api/facility-manual-payment-methods/space/{spaceId}` — replace list (body: array of methods)
- `GET /api/facility-manual-payment-methods/space/{spaceId}/checkout` — enabled methods for buyers; empty → tenant `/api/manual-payment-methods` fallback

## Table `facility_manual_payment_request`

- `facilitySpaceId`, `facilityBookingId` (nullable FK SET NULL)
- `amountDue`, method type, requester fields, proof fields
- `status`: `REQUESTED` \| `RECEIVED` \| `VOIDED` \| `CANCELLED`
- `tenantId`, timestamps

### Endpoints

- Criteria list: `GET /api/facility-manual-payments?...` (`facilitySpaceId`, `facilityBookingId`, `status`, `search`, pagination)
- `GET/PATCH/DELETE /api/facility-manual-payments/{id}`
- `POST /api/facility-manual-payments` — create request
- `POST /api/facility-manual-payments/{id}/mark-received`

JSON accepts `manualPaymentMethodType` (alias of `paymentMethodType`) and `requesterName` (splits to first/last).

### Mark RECEIVED

When status → `RECEIVED`, linked booking `DEPOSIT_PENDING` / `REQUESTED` / `APPROVED` → `CONFIRMED` (idempotent).

## Stripe

- `STRIPE_ONLY` / `HYBRID`: `create-deposit-intent` / confirm-deposit (`FACILITY_DEPOSIT` metadata) remain available.
- `MANUAL_ONLY` / `OFF`: `create-deposit-intent` returns 400 (`stripeNotAllowed`).

## Batch

- `POST /api/batch-jobs/facility-manual-payment-confirmation-email`
- Monitoring lists `FACILITY_MANUAL_PAYMENT_CONFIRMATION_EMAIL` and `FACILITY_BOOKING_REMINDER`

## Frontend routes

- Methods admin: `/admin/facilities/spaces/[id]/manual-payment-methods`
- Inbox: `/admin/facility-manual-payments`
- Booking inbox: **Mark deposit received** on `DEPOSIT_PENDING`
- Export: `/admin/facilities/export`
- Public: `/facilities` success + `/facilities/manual-checkout?spaceId=&bookingId=`
- Hub: `/t/[tenantId]/facilities/...`

## Implemented checklist

- [x] Schema + migration (`payment_flow_mode`, MP method/request tables)
- [x] Service Liquibase + REST + workflow gates / RECEIVED→CONFIRMED
- [x] Batch confirmation email + monitoring registration
- [x] Admin payment-flow switch + Mark deposit received + create/checkout mapping
- [x] Hub footer `/t/*` maroon styling
