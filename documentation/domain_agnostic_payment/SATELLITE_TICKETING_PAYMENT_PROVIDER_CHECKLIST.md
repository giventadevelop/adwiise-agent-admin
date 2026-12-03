# Satellite ticketing — payment provider readiness checklist

## Purpose

Before a satellite domain (tenant) sells tickets—Stripe checkout, Hybrid, Manual Only, or **Add Sold Ticket**—the tenant must have a complete Stripe row in `payment_provider_config`.

Backend create of `event-ticket-transactions` requires `paymentMethodDomainId` and validates `(tenantId, paymentMethodDomainId)` via triple validation. Missing or mismatched config returns `400` (`tripleValidationFailed` / `missingPaymentMethodDomainId`).

Related: [TRIPLE_VALIDATION_SUMMARY.md](./Stripe_webhook_issue_analysis/TRIPLE_VALIDATION_SUMMARY.md) · [HTML checklist](./SATELLITE_TICKETING_PAYMENT_PROVIDER_CHECKLIST.html).

## Ready vs incomplete

Stripe ticketing is **ready** when the tenant has an **active** Stripe credential with:

| Requirement | Where it lives |
|-------------|----------------|
| Stripe provider row | `payment_provider_config.provider_name = STRIPE` |
| Payment Method Domain ID (`pmd_…`) | Column `payment_method_domain_id` (also mirrored in `configuration_json`) |
| Webhook secret | `webhook_secret_encrypted` |
| Active | `is_active = true` |

Admin UI: **Tenant Settings → Integrations → Payment gateways** (`TenantPaymentGateways`). Saving now persists `paymentMethodDomainId` on the backend credential API.

## Operator checklist (satellite go-live)

1. Create / approve the satellite tenant (`tenantId`, hostname, Clerk satellite).
2. Deploy the Amplify app with matching:
   - `NEXT_PUBLIC_TENANT_ID=<tenantId>`
   - `NEXT_PUBLIC_PAYMENT_METHOD_DOMAIN_ID=pmd_…` (must match the DB row for this tenant)
   - Stripe keys as required by that satellite’s env model
3. In Admin → Tenant Settings for that tenant → **Integrations**:
   - Add **STRIPE** gateway
   - Set **Payment Method Domain ID**
   - Set **Webhook secret** (`whsec_…`)
   - Save and confirm badge **Configured**
4. Only then create ticketed events / enable sales.
5. Verify: Event form shows no amber payment banner; Tickets list allows **Add Sold Ticket**.

## Product gates (hybrid)

| Surface | Behavior |
|---------|----------|
| Event create/edit (ticketed / payment modes) | **Warn** — amber banner + **Configure payments** CTA; draft save still allowed |
| Add Sold Ticket / ticket create API | **Hard block** until readiness passes |
| Public Stripe checkout | Still requires Amplify env PMD; keep aligned with DB |

## Local / shared test Stripe

To clone an existing STRIPE `payment_provider_config` (PMD + webhook ciphertext) onto satellite tenants:

```text
node scripts/seed-local-payment-provider-config.cjs
```

Uses local Docker Postgres (`adwiise_agent_db`, `postgres`/`postgres`). Prefer the Integrations UI once the backend with PMD persistence is running.

## Troubleshooting

| Symptom | Likely cause |
|---------|----------------|
| `tripleValidationFailed` | Tenant has no row for that `pmd_…`, or PMD never written to `payment_method_domain_id` |
| `missingPaymentMethodDomainId` | Create payload omitted PMD |
| Banner says Incomplete (webhook) | Webhook secret not saved on the Stripe row |
| Badge Configured but checkout fails | Amplify `NEXT_PUBLIC_PAYMENT_METHOD_DOMAIN_ID` differs from DB PMD |

## Code references

- Readiness helper: `src/lib/payments/tenantPaymentReadiness.ts`
- Server action: `src/app/admin/payments/TenantPaymentReadinessActions.ts`
- Banner: `src/components/admin/TenantPaymentReadinessBanner.tsx`
- Integrations UI: `src/app/admin/tenant-management/components/TenantPaymentGateways.tsx`
- Backend save/read PMD: `PaymentGatewayCredentialService` / `PaymentGatewayCredentialDTO` in `adwiise-agent-service`
