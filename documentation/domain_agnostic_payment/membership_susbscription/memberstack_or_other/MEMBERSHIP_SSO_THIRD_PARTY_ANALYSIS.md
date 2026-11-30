# Membership SSO and Third-Party Membership Analysis

- **Date:** 2026-11-30
- **Status:** Analysis only. No code changed. Decisions on hold until Gain reviews.
- **HTML version:** `MEMBERSHIP_SSO_THIRD_PARTY_ANALYSIS.html` (same folder)
- **Earlier setup doc (site repos):** `documentation/domain_agnostic_payment/membership_susbscription/memberstack_or_other/CLERK_MEMBERSTACK_INTEGRATION_FEASIBILITY_AND_SETUP.html` in kcnj-prod, kcnj-temp, mcefee-temp, mosc-temp, bst-school-demo

## 1. Summary

The third-party product is **Memberstack**. It lives only on a `/member-portal` page in the tenant sites. Members never arrive signed in because Memberstack cannot accept Clerk as a login source: its "Custom SSO" feature works the other way round (Memberstack is the identity provider that logs people into Circle, Discourse and similar apps). No configuration on our side can fix that direction.

We already own a working Clerk + Stripe membership system (plans, subscriptions, Stripe Checkout, webhooks, a renewal batch job, admin screens). It runs on each tenant site under the same Clerk session, so sign-in is already seamless there.

**Recommendation:** retire Memberstack and finish the in-house Clerk + Stripe path. Remaining work: member-only page gating, a Stripe Customer Portal button, one-live-subscription protection, webhook idempotency, admin polish.

## 2. How it is integrated today

### 2.1 Memberstack (the "link out")

| Area | What exists |
|---|---|
| Code | `src/app/member-portal/MemberPortalClient.tsx` in kcnj-prod, kcnj-temp, mcefee-temp, mosc-temp, md-strikers, roy-and-bindu-productions, bst-school-demo. Loads `@memberstack/dom` and opens Memberstack's own LOGIN / SIGNUP / PROFILE modals and `purchasePlansWithCheckout`. Header shows a "Members" link to `/member-portal` for signed-in users. |
| Clerk link | None in code. The page tells users to pick "Sign in with Clerk" in the Memberstack modal if an admin set it up. No Clerk token, user id or email is passed to Memberstack. |
| Config | `NEXT_PUBLIC_MEMBERSTACK_PUBLIC_KEY`, `NEXT_PUBLIC_MEMBERSTACK_FREE_PLAN_ID`, `NEXT_PUBLIC_MEMBERSTACK_BRONZE_PRICE_ID` in `next.config.mjs` and `.env.production`. Every site and the admin app use the same Memberstack app id. |
| Admin, service, batch jobs, database | No Memberstack code, tables or columns. Memberstack members and payments are invisible to our database, admin screens and reports. |

### 2.2 In-house membership (already working)

| Layer | What exists |
|---|---|
| Database | `membership_plan` (per tenant, `stripe_price_id`, `stripe_product_id`), `membership_subscription` (per `user_profile`, Stripe subscription and customer ids, status, periods, reconciliation fields), `membership_subscription_reconciliation_log`. `tenant_settings.is_membership_subscription_enabled` turns the feature on. |
| adwiise-agent-service | `MembershipPlanResource`, `MembershipSubscriptionResource`, `StripeSubscriptionWebhookHandler` (`checkout.session.completed`, `customer.subscription.created/updated/deleted`, `invoice.payment_succeeded/failed`), keyed by `tenantId`, `userProfileId`, `membershipPlanId` in Stripe metadata. |
| adwiise-agent-batch-jobs | `SubscriptionRenewalJobConfig` (reader, processor, writer) reconciles periods and status with Stripe. |
| Tenant sites | `/membership`, `/membership/plans`, `/membership/subscribe/[planId]`, `/membership/manage`, `/membership/success`, `/membership/qr`, `/api/stripe/membership-checkout`, `/api/stripe/membership-payment-intent`. Users are signed in with Clerk (including Google), so there is no handoff. |
| Admin | `/admin/membership/plans`, `/admin/membership/subscriptions`, "Enable Membership Subscription" switch in Tenant Settings. |
| Evidence (local DB, 2026-11-30) | 8 plans across 4 tenants, all with Stripe price ids. 2 ACTIVE subscriptions with Stripe subscription ids (tenant_demo_002, mosc_malankara_orthodox_2). |

## 3. Why the sign-in handoff fails

1. **Wrong direction (main cause).** Memberstack Custom SSO makes Memberstack the OpenID Connect provider for other apps. It does not accept an outside provider such as Clerk. Memberstack staff say the same in community answers. The Clerk OAuth application created for it is valid, but Memberstack has no field to use it. The earlier setup doc (section 5a) recorded this: the Edit SSO App screen only shows Memberstack's own generated Client ID and Secret.
2. **No token handoff in code.** `/member-portal` never sends the Clerk session anywhere, and the `/member-portal/callback` route named in the setup doc does not exist.
3. **Two accounts per person.** A member has a Clerk account (our sites) and a separate Memberstack account with its own password or social login, with no link between them.
4. **Config defects.** `MEMBERSTACK_SECRET_KEY` holds the public key (`pk_...`), not a secret key (`sk_...`). `MEMBERSTACK_CLERK_Client ID` has a space in its name, so it never loads. These would break any server-side Memberstack call.
5. **Not multi-tenant.** One shared Memberstack project for every tenant mixes all tenants' members, plans and payouts.

**Can it be fixed?** Not as designed. The only Memberstack-compatible route is the reverse: make Memberstack the login for everything and drop Clerk, which would undo the Clerk multi-role and satellite-domain work. Not recommended.

## 4. Alternatives compared

| Option | SSO from Clerk | Recurring billing | Multi-tenant fit | Data in our DB | Cost |
|---|---|---|---|---|---|
| Memberstack (today) | No, it is IdP only | Yes, its own Stripe | One project per tenant needed | No | About $25-79/mo per project plus fees |
| Memberful | Generic OIDC SSO option, built around Memberful's hosted sign-in and checkout | Yes (Stripe) | One account per tenant | Only via webhooks/API | Monthly fee plus percentage per transaction |
| Outseta | Mainly acts as its own IdP; accepting Clerk is not its normal mode | Yes (all-in-one) | One account per tenant | Only via webhooks/API | Monthly fee plus percentage |
| **Clerk + Stripe (in-house)** | **Yes, same session, nothing to hand off** | **Yes, already built** | **Native (tenant_id everywhere)** | **Yes** | **Stripe fees only** |

Any third-party platform also needs its own vendor account, plans and payout setup per tenant, plus a sync job back into `membership_subscription` for admin reports. That is more work than closing the gaps below.

## 5. Recommendation: finish Clerk + Stripe

### 5.1 Database changes

Follow `database_schema_guidelines.mdc` and the canonical schema file's current style (per-table `*_id_seq`, CREATE TABLE only, DROP at top in reverse order, `tenant_id varchar(255)`, `created_at`/`updated_at` with the update trigger).

**1. One live subscription per member per tenant** (stops double charges from repeated checkouts):

```sql
CREATE UNIQUE INDEX ux_membership_subscription__tenant_user_live
    ON public.membership_subscription (tenant_id, user_profile_id)
    WHERE subscription_status IN ('ACTIVE', 'TRIAL', 'PAST_DUE');
```

**2. Webhook idempotency** for Stripe membership events (same pattern as `clerk_webhook_event` and `givebutter_webhook_event`):

```sql
CREATE SEQUENCE IF NOT EXISTS public.stripe_webhook_event_id_seq START WITH 1 INCREMENT BY 1;

CREATE TABLE public.stripe_webhook_event (
    id bigint DEFAULT nextval('public.stripe_webhook_event_id_seq'::regclass) NOT NULL,
    tenant_id character varying(255),
    stripe_event_id character varying(255) NOT NULL,
    event_type character varying(100) NOT NULL,
    stripe_object_id character varying(255),
    processing_status character varying(20) DEFAULT 'RECEIVED' NOT NULL,
    error_message text,
    payload_json text,
    received_at timestamp without time zone DEFAULT now() NOT NULL,
    processed_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT stripe_webhook_event_pkey PRIMARY KEY (id),
    CONSTRAINT ux_stripe_webhook_event__event_id UNIQUE (stripe_event_id),
    CONSTRAINT check_stripe_webhook_event_status CHECK (processing_status IN ('RECEIVED', 'PROCESSED', 'FAILED', 'SKIPPED'))
);
```

**3. What a plan unlocks** (optional; skip if every paid plan unlocks the same things and gate on "has a live subscription"):

```sql
CREATE SEQUENCE IF NOT EXISTS public.membership_plan_benefit_id_seq START WITH 1 INCREMENT BY 1;

CREATE TABLE public.membership_plan_benefit (
    id bigint DEFAULT nextval('public.membership_plan_benefit_id_seq'::regclass) NOT NULL,
    tenant_id character varying(255) NOT NULL,
    membership_plan_id bigint NOT NULL,
    benefit_code character varying(100) NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT membership_plan_benefit_pkey PRIMARY KEY (id),
    CONSTRAINT ux_membership_plan_benefit__plan_code UNIQUE (tenant_id, membership_plan_id, benefit_code),
    CONSTRAINT fk_membership_plan_benefit__plan_id FOREIGN KEY (membership_plan_id) REFERENCES public.membership_plan(id) ON DELETE CASCADE
);
```

Example `benefit_code` values: `MEMBER_CONTENT`, `MEMBER_DIRECTORY`, `EVENT_DISCOUNT`.

**4. Small fixes:** `membership_subscription_reconciliation_log.id` has no default (give it its own sequence). `promotion_email_template.id` borrows `membership_subscription_id_seq` (give it its own).

No change to `user_profile`: `membership_subscription.stripe_customer_id` already ties a member to Stripe.

### 5.2 adwiise-agent-service

- Record each Stripe event in `stripe_webhook_event` and skip duplicates before `StripeSubscriptionWebhookHandler` runs.
- Add `GET /api/membership-subscriptions/me/status?tenantId=` returning live status, plan, period end and benefit codes, for page gating.
- Add a Stripe Customer Portal session endpoint (or do it in the site route) for card changes and cancellation.
- Turn a one-live-subscription index violation into a friendly "you already have a membership" error instead of a 500.
- CRUD for `membership_plan_benefit` if that table is adopted.

### 5.3 Tenant sites (every repo with `/membership`)

- Server helper `getMembershipStatus()` and a `<MembersOnly>` server wrapper to gate member pages. Signed-out visitors go to Clerk sign-in with a return URL; non-members go to `/membership/plans`.
- Point the header "Members" link at the gated member area. Add "Manage billing" on `/membership/manage` (Stripe Customer Portal).
- Remove `/member-portal`, `@memberstack/dom`, the Memberstack `next.config.mjs` entries and env vars.

### 5.4 Admin app

- Remove Memberstack env vars from `.env.local` and `.env.production`.
- Membership Subscriptions: filter by status, show Stripe links, add "Cancel at period end" and "Resync from Stripe".
- Membership Plans: benefits picker if `membership_plan_benefit` is adopted; warn when a plan has no `stripe_price_id`.
- Tenant Settings: when membership is enabled, warn if the tenant has no Stripe `payment_provider_config` or no active plan.

### 5.5 Batch jobs

- Keep `SubscriptionRenewalJob` as the safety net; mark subscriptions `EXPIRED` when the period has ended and Stripe shows no renewal.

### 5.6 Rough size

About 2-4 days: schema plus service (1 day), site gating and portal button rolled out to every tenant repo (1-2 days), admin polish and Memberstack removal (half to one day).

## 6. Open decisions (on hold for Gain)

1. Retire Memberstack and go in-house (recommended), or keep evaluating a vendor.
2. Gate by "any live membership" (simpler) or by per-plan benefits (`membership_plan_benefit`).
3. Which tenant pilots first (mosc_malankara_orthodox_2 already has an active subscription locally).

## 7. Sources

- [Memberstack: Custom SSO Integrations](https://docs.memberstack.com/hc/en-us/articles/8161104982043)
- [Memberstack community: receiving OpenID tokens for user creation](https://docs.memberstack.com/hc/en-us/community/posts/22628281359003-How-to-configure-Memberstack-to-receive-OpenID-tokens-for-user-creation)
- [Memberstack as IdP for Softr and Circle](https://docs.memberstack.com/hc/en-us/community/posts/11531153824155-How-to-use-Memberstack-as-identity-provider-for-Softr-site-and-Circle-community-with-single-sign-on-across-platforms)
- [Memberful: generic OIDC SSO](https://memberful.com/docs/integrations/sso/generic)
- [Outseta: SSO via OpenID Connect](https://go.outseta.com/support/kb/articles/amRZYjmJ/how-to-enable-single-sign-on-sso-via-openid-connect-to-authenticate-users-into-multiple-platforms)
