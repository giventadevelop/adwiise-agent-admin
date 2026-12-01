import 'server-only';

import { auth } from '@clerk/nextjs/server';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl, getTenantId } from '@/lib/env';
import type { MembershipPlanDTO, MembershipSubscriptionDTO } from '@/types';

/**
 * Membership billing through adwiise-agent-service (/api/membership-billing). The service picks the
 * Stripe account: the platform account or the tenant's own, per tenant settings. This app never holds
 * a tenant's Stripe secret key, so membership checkouts must not call Stripe directly from here.
 */

export type MembershipStatus = {
  signedIn: boolean;
  member: boolean;
  userProfileId?: number;
  subscriptionId?: number;
  status?: string;
  planName?: string;
  membershipPlanId?: number;
  currentPeriodEnd?: string;
  cancelAtPeriodEnd?: boolean;
  canManageBilling?: boolean;
};

export class MembershipBillingError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number
  ) {
    super(message);
  }
}

async function readError(res: Response, fallback: string): Promise<MembershipBillingError> {
  let message = fallback;
  let code = 'error.unknown';
  try {
    const body = await res.json();
    message = body?.message || fallback;
    code = body?.error || code;
  } catch {
    // keep fallback
  }
  return new MembershipBillingError(message, code, res.status);
}

/** The signed-in person's user profile id on this tenant, or null when signed out / no profile yet. */
export async function getCurrentMemberProfileId(): Promise<number | null> {
  const { userId } = await auth();
  if (!userId) return null;
  const params = new URLSearchParams({
    'userId.equals': userId,
    'tenantId.equals': getTenantId(),
    size: '1',
  });
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/user-profiles?${params}`, { cache: 'no-store' });
  if (!res.ok) return null;
  const rows = (await res.json()) as Array<{ id?: number }>;
  return Array.isArray(rows) && rows[0]?.id ? rows[0].id : null;
}

/** Start Stripe Checkout for the signed-in member. Throws MembershipBillingError (409 when already a member). */
export async function createMembershipCheckout(
  membershipPlanId: number,
  successUrl: string,
  cancelUrl: string
): Promise<{ sessionUrl: string; sessionId: string; stripeAccountMode: string }> {
  const userProfileId = await getCurrentMemberProfileId();
  if (!userProfileId) {
    throw new MembershipBillingError('Please sign in and finish your profile before subscribing.', 'error.noprofile', 401);
  }
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/membership-billing/checkout-session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tenantId: getTenantId(), userProfileId, membershipPlanId, successUrl, cancelUrl }),
  });
  if (!res.ok) {
    throw await readError(res, 'Could not start checkout');
  }
  const body = await res.json();
  return { sessionUrl: body.url, sessionId: body.sessionId, stripeAccountMode: body.stripeAccountMode };
}

/**
 * Record the subscription of a finished Checkout Session (works for either Stripe account).
 * Returns null when the session is not a membership checkout of this tenant.
 */
export async function confirmMembershipCheckout(sessionId: string): Promise<{
  recorded: boolean;
  paymentStatus?: string;
  subscription?: MembershipSubscriptionDTO | null;
  plan?: MembershipPlanDTO | null;
} | null> {
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/membership-billing/confirm-checkout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tenantId: getTenantId(), sessionId }),
  });
  if (!res.ok) {
    return null;
  }
  const body = await res.json();
  if (!body.recorded || !body.subscriptionId) {
    return { recorded: false, paymentStatus: body.paymentStatus };
  }
  const subRes = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/membership-subscriptions/${body.subscriptionId}`, {
    cache: 'no-store',
  });
  const subscription = subRes.ok ? ((await subRes.json()) as MembershipSubscriptionDTO) : null;
  const planId = subscription?.membershipPlanId;
  let plan: MembershipPlanDTO | null = null;
  if (planId) {
    const planRes = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/membership-plans/${planId}`, { cache: 'no-store' });
    plan = planRes.ok ? ((await planRes.json()) as MembershipPlanDTO) : null;
  }
  return { recorded: true, paymentStatus: body.paymentStatus, subscription, plan };
}

/** Is the signed-in person a member of this tenant. */
export async function getMembershipStatus(): Promise<MembershipStatus> {
  const { userId } = await auth();
  if (!userId) return { signedIn: false, member: false };
  const userProfileId = await getCurrentMemberProfileId();
  if (!userProfileId) return { signedIn: true, member: false };
  const params = new URLSearchParams({ tenantId: getTenantId(), userProfileId: String(userProfileId) });
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/membership-billing/status?${params}`, { cache: 'no-store' });
  if (!res.ok) return { signedIn: true, member: false, userProfileId };
  const body = await res.json();
  return { signedIn: true, userProfileId, ...body, member: Boolean(body.member) };
}

/** Stripe billing portal URL (update card, cancel) for the signed-in member. */
export async function createMembershipBillingPortalUrl(returnUrl: string): Promise<string> {
  const userProfileId = await getCurrentMemberProfileId();
  if (!userProfileId) {
    throw new MembershipBillingError('Please sign in first.', 'error.noprofile', 401);
  }
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/membership-billing/billing-portal`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tenantId: getTenantId(), userProfileId, returnUrl }),
  });
  if (!res.ok) {
    throw await readError(res, 'Could not open billing');
  }
  return (await res.json()).url as string;
}
