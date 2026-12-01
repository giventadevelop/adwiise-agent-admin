'use server';

import { resolveAdminMutationTenantId } from '@/app/admin/adminAccessServer';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl, getAppUrl } from '@/lib/env';

/** What the service returns for a tenant's membership Stripe account. Secrets are never included. */
export type MembershipStripeAccountView = {
  tenantId: string;
  mode: 'PLATFORM' | 'TENANT';
  platformKeyConfigured: boolean;
  platformMembershipWebhookConfigured: boolean;
  publishableKey: string | null;
  secretKeySet: boolean;
  webhookSecretSet: boolean;
  stripeAccountId: string | null;
  stripeAccountName: string | null;
  verifiedAt: string | null;
  /** Endpoint to add in the tenant's Stripe account (Developers, Webhooks). */
  tenantWebhookUrl: string;
  /** Endpoint to add once in the platform Stripe account. */
  platformWebhookUrl: string;
};

async function errorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    return body?.message || fallback;
  } catch {
    return fallback;
  }
}

function withWebhookUrls(view: Omit<MembershipStripeAccountView, 'tenantWebhookUrl' | 'platformWebhookUrl'>): MembershipStripeAccountView {
  const base = getAppUrl().replace(/\/$/, '');
  return {
    ...view,
    tenantWebhookUrl: `${base}/api/webhooks/stripe/membership?tenantId=${encodeURIComponent(view.tenantId)}`,
    platformWebhookUrl: `${base}/api/webhooks/stripe/membership`,
  };
}

export async function fetchMembershipStripeAccountServer(tenantId: string): Promise<MembershipStripeAccountView> {
  const scopedTenantId = await resolveAdminMutationTenantId(tenantId);
  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/membership-billing/stripe-account?tenantId=${encodeURIComponent(scopedTenantId)}`,
    { cache: 'no-store' }
  );
  if (!res.ok) {
    throw new Error(await errorMessage(res, 'Could not load the membership Stripe account'));
  }
  return withWebhookUrls(await res.json());
}

/**
 * Save the tenant's own Stripe keys. For each key: undefined keeps the saved value, '' removes it.
 */
export async function saveMembershipStripeAccountServer(input: {
  tenantId: string;
  publishableKey?: string;
  secretKey?: string;
  webhookSecret?: string;
}): Promise<MembershipStripeAccountView> {
  const tenantId = await resolveAdminMutationTenantId(input.tenantId);
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/membership-billing/stripe-account`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tenantId,
      publishableKey: input.publishableKey ?? null,
      secretKey: input.secretKey ?? null,
      webhookSecret: input.webhookSecret ?? null,
    }),
  });
  if (!res.ok) {
    throw new Error(await errorMessage(res, 'Could not save the Stripe keys'));
  }
  return withWebhookUrls(await res.json());
}

/** Check the saved secret key with Stripe. */
export async function testMembershipStripeAccountServer(tenantId: string): Promise<MembershipStripeAccountView> {
  const scopedTenantId = await resolveAdminMutationTenantId(tenantId);
  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/membership-billing/stripe-account/test?tenantId=${encodeURIComponent(scopedTenantId)}`,
    { method: 'POST' }
  );
  if (!res.ok) {
    throw new Error(await errorMessage(res, 'Stripe connection check failed'));
  }
  return withWebhookUrls(await res.json());
}
