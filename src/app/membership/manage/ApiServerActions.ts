"use server";
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl, getAppUrl, getTenantId } from '@/lib/env';
import { withTenantId } from '@/lib/withTenantId';
import type { MembershipSubscriptionDTO } from '@/types';
import {
  createMembershipBillingPortalUrl,
  getCurrentMemberProfileId,
  MembershipBillingError,
} from '@/lib/membership/membershipBillingServer';

const API_BASE_URL = getApiBaseUrl();

/**
 * Fetch user's current subscription
 */
export async function fetchUserSubscriptionServer(
  userProfileId: number
): Promise<MembershipSubscriptionDTO | null> {
  if (!API_BASE_URL) {
    throw new Error('API base URL not configured');
  }

  if (!userProfileId) {
    return null;
  }

  const params = new URLSearchParams();
  params.append('userProfileId.equals', String(userProfileId));
  params.append('tenantId.equals', getTenantId());
  // Include ACTIVE, TRIAL, and CANCELLED subscriptions (CANCELLED for subscriptions scheduled to cancel)
  params.append('subscriptionStatus.in', 'ACTIVE,TRIAL,CANCELLED');
  params.append('sort', 'createdAt,desc');
  params.append('size', '1');

  const url = `${getAppUrl()}/api/proxy/membership-subscriptions?${params.toString()}`;
  const res = await fetchWithJwtRetry(url, {
    method: 'GET',
    cache: 'no-store',
  });

  if (!res.ok) {
    if (res.status === 404) {
      return null;
    }
    console.error('Failed to fetch user subscription:', res.status, await res.text());
    return null;
  }

  const data = await res.json();
  if (Array.isArray(data) && data.length > 0) {
    return data[0] as MembershipSubscriptionDTO;
  }
  return null;
}

/**
 * Update subscription (e.g., upgrade, downgrade)
 */
export async function updateSubscriptionServer(
  subscriptionId: number,
  payload: Partial<MembershipSubscriptionDTO>
): Promise<MembershipSubscriptionDTO> {
  if (!API_BASE_URL) {
    throw new Error('API base URL not configured');
  }

  const finalPayload = withTenantId({
    ...payload,
    id: subscriptionId,
  });

  // Use proxy API route instead of direct backend call
  const url = `${getAppUrl()}/api/proxy/membership-subscriptions/${subscriptionId}`;
  const res = await fetchWithJwtRetry(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/merge-patch+json',
    },
    body: JSON.stringify(finalPayload),
    cache: 'no-store',
  });

  if (!res.ok) {
    const errorBody = await res.text();
    console.error('Failed to update subscription:', res.status, errorBody);
    throw new Error('Failed to update subscription');
  }

  return res.json();
}

/**
 * Cancel the signed-in member's subscription at the end of the paid period.
 * The backend cancels it in Stripe, in the account the subscription lives in (platform or the tenant's own),
 * so the member is not charged again. The membership stays active until the period ends.
 */
export async function cancelSubscriptionServer(
  subscriptionId: number,
  cancellationReason?: string
): Promise<MembershipSubscriptionDTO> {
  const userProfileId = await getCurrentMemberProfileId();
  const subRes = await fetchWithJwtRetry(`${API_BASE_URL}/api/membership-subscriptions/${subscriptionId}`, { cache: 'no-store' });
  const current = subRes.ok ? ((await subRes.json()) as MembershipSubscriptionDTO) : null;
  if (!userProfileId || !current || current.userProfileId !== userProfileId || current.tenantId !== getTenantId()) {
    throw new Error('Subscription not found');
  }
  const res = await fetchWithJwtRetry(`${API_BASE_URL}/api/membership-subscriptions/${subscriptionId}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cancellationReason: cancellationReason || null }),
    cache: 'no-store',
  });
  if (!res.ok) {
    console.error('Failed to cancel subscription:', res.status, await res.text());
    throw new Error('Failed to cancel subscription');
  }
  return res.json();
}

/**
 * Stripe billing portal for the signed-in member (update card, see invoices, cancel).
 * Returns { error } instead of throwing so the message reaches the page in production.
 */
export async function openMembershipBillingPortalServer(): Promise<{ url?: string; error?: string }> {
  try {
    const url = await createMembershipBillingPortalUrl(`${getAppUrl()}/membership/manage`);
    return { url };
  } catch (error) {
    if (error instanceof MembershipBillingError) {
      return { error: error.message };
    }
    console.error('Failed to open billing portal:', error);
    return { error: 'Could not open billing. Please try again.' };
  }
}

/**
 * Update payment method for subscription
 * This would typically involve creating a new Stripe setup intent or payment method
 */
export async function updatePaymentMethodServer(
  subscriptionId: number,
  paymentMethodId: string
): Promise<MembershipSubscriptionDTO> {
  if (!API_BASE_URL) {
    throw new Error('API base URL not configured');
  }

  // This would call a backend endpoint to update the payment method
  // The backend would handle Stripe payment method update
  const payload = withTenantId({
    id: subscriptionId,
    stripePaymentMethodId: paymentMethodId,
  });

  const url = `${API_BASE_URL}/api/membership-subscriptions/${subscriptionId}/payment-method`;
  const res = await fetchWithJwtRetry(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/merge-patch+json',
    },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });

  if (!res.ok) {
    const errorBody = await res.text();
    console.error('Failed to update payment method:', res.status, errorBody);
    throw new Error('Failed to update payment method');
  }

  return res.json();
}



