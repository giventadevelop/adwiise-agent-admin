"use server";
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl, getAppUrl } from '@/lib/env';
import { createMembershipCheckout, MembershipBillingError } from '@/lib/membership/membershipBillingServer';
import { withTenantId } from '@/lib/withTenantId';
import type { MembershipPlanDTO, UserProfileDTO } from '@/types';

const API_BASE_URL = getApiBaseUrl();

/**
 * Fetch a specific membership plan by ID
 */
export async function fetchMembershipPlanServer(planId: number): Promise<MembershipPlanDTO | null> {
  if (!API_BASE_URL) {
    throw new Error('API base URL not configured');
  }

  if (!planId) {
    return null;
  }

  const url = `${getAppUrl()}/api/proxy/membership-plans/${planId}`;
  const res = await fetchWithJwtRetry(url, {
    method: 'GET',
    cache: 'no-store',
  });

  if (!res.ok) {
    if (res.status === 404) {
      return null;
    }
    console.error('Failed to fetch membership plan:', res.status, await res.text());
    throw new Error('Failed to fetch membership plan');
  }

  return res.json();
}

/**
 * Start Stripe Checkout for subscription signup.
 * The backend creates the session in the tenant's chosen Stripe account (platform or the tenant's own),
 * so this app never needs the tenant's secret key. Errors come back as { error } because Next.js hides
 * thrown server action messages in production.
 */
export async function createSubscriptionCheckoutSessionServer(
  planId: number,
  successUrl: string,
  cancelUrl: string
): Promise<{ sessionUrl?: string; error?: string; alreadyMember?: boolean }> {
  try {
    const { sessionUrl } = await createMembershipCheckout(planId, successUrl, cancelUrl);
    return { sessionUrl };
  } catch (error) {
    if (error instanceof MembershipBillingError) {
      return { error: error.message, alreadyMember: error.status === 409 };
    }
    console.error('[MEMBERSHIP-CHECKOUT] Failed to start checkout:', error);
    return { error: 'Could not start checkout. Please try again.' };
  }
}

/**
 * Create user profile from Clerk user data
 * Used when profile doesn't exist before subscription payment
 */
export async function createUserProfileFromClerkUser({
  userId,
  email,
  firstName,
  lastName,
  phone,
  imageUrl,
}: {
  userId: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  imageUrl?: string;
}): Promise<UserProfileDTO> {
  if (!userId) {
    const error = new Error('UserId is required to create user profile');
    console.error('[MEMBERSHIP-SUBSCRIBE] createUserProfileFromClerkUser validation failed:', {
      error: error.message,
      userId: userId || 'missing',
    });
    throw error;
  }

  if (!email) {
    const error = new Error('Email is required to create user profile');
    console.error('[MEMBERSHIP-SUBSCRIBE] createUserProfileFromClerkUser validation failed:', {
      error: error.message,
      email: email || 'missing',
      userId,
    });
    throw error;
  }

  const baseUrl = getAppUrl();
  if (!baseUrl) {
    const error = new Error('NEXT_PUBLIC_APP_URL is not configured. Cannot create user profile.');
    console.error('[MEMBERSHIP-SUBSCRIBE] createUserProfileFromClerkUser configuration error:', {
      error: error.message,
      userId,
      email,
    });
    throw error;
  }

  const now = new Date().toISOString();

  let profileData;
  try {
    profileData = withTenantId({
      userId,
      email,
      firstName: firstName || 'User',
      lastName: lastName || '',
      phone: phone || '',
      profileImageUrl: imageUrl || '',
      userRole: 'MEMBER',
      userStatus: 'PENDING_APPROVAL',
      createdAt: now,
      updatedAt: now,
    });
  } catch (tenantErr) {
    const error = tenantErr instanceof Error
      ? new Error(`Failed to prepare profile data: ${tenantErr.message}`)
      : new Error('Failed to prepare profile data: Unknown error');
    console.error('[MEMBERSHIP-SUBSCRIBE] createUserProfileFromClerkUser tenant ID error:', {
      error: error.message,
      originalError: tenantErr instanceof Error ? tenantErr.message : String(tenantErr),
      userId,
      email,
    });
    throw error;
  }

  console.log('[MEMBERSHIP-SUBSCRIBE] Creating user profile:', {
    userId,
    email,
    tenantId: profileData.tenantId,
    baseUrl,
  });

  let response;
  try {
    const profileUrl = `${baseUrl}/api/proxy/user-profiles`;
    console.log('[MEMBERSHIP-SUBSCRIBE] POST request to:', profileUrl);

    response = await fetchWithJwtRetry(
      profileUrl,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profileData),
      },
      '[MEMBERSHIP-SUBSCRIBE] create-user-profile'
    );
  } catch (fetchErr) {
    const error = fetchErr instanceof Error
      ? new Error(`Network error while creating user profile: ${fetchErr.message}`)
      : new Error('Network error while creating user profile: Unknown error');
    console.error('[MEMBERSHIP-SUBSCRIBE] createUserProfileFromClerkUser fetch error:', {
      error: error.message,
      originalError: fetchErr instanceof Error ? {
        message: fetchErr.message,
        stack: fetchErr.stack,
        name: fetchErr.name,
      } : String(fetchErr),
      userId,
      email,
      baseUrl,
    });
    throw error;
  }

  if (!response.ok) {
    let errorText = '';
    try {
      errorText = await response.text();
    } catch (textErr) {
      errorText = `Failed to read error response: ${textErr instanceof Error ? textErr.message : String(textErr)}`;
    }

    const error = new Error(`Failed to create user profile: ${response.status} - ${errorText}`);
    console.error('[MEMBERSHIP-SUBSCRIBE] Failed to create user profile:', {
      status: response.status,
      statusText: response.statusText,
      error: errorText,
      userId,
      email,
      tenantId: profileData.tenantId,
    });
    throw error;
  }

  let createdProfile;
  try {
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      const errorText = await response.text();
      const error = new Error(`Invalid response format: expected JSON, got ${contentType}`);
      console.error('[MEMBERSHIP-SUBSCRIBE] createUserProfileFromClerkUser invalid response format:', {
        error: error.message,
        contentType,
        responseBody: errorText.substring(0, 500), // First 500 chars
        userId,
        email,
      });
      throw error;
    }

    createdProfile = await response.json();

    if (!createdProfile || !createdProfile.id) {
      const error = new Error('Profile creation succeeded but response missing ID');
      console.error('[MEMBERSHIP-SUBSCRIBE] createUserProfileFromClerkUser invalid response:', {
        error: error.message,
        response: createdProfile,
        userId,
        email,
      });
      throw error;
    }
  } catch (jsonErr) {
    const error = jsonErr instanceof Error
      ? new Error(`Failed to parse profile creation response: ${jsonErr.message}`)
      : new Error('Failed to parse profile creation response: Unknown error');
    console.error('[MEMBERSHIP-SUBSCRIBE] createUserProfileFromClerkUser JSON parse error:', {
      error: error.message,
      originalError: jsonErr instanceof Error ? {
        message: jsonErr.message,
        stack: jsonErr.stack,
        name: jsonErr.name,
      } : String(jsonErr),
      userId,
      email,
      status: response.status,
    });
    throw error;
  }

  console.log('[MEMBERSHIP-SUBSCRIBE] User profile created successfully:', {
    profileId: createdProfile.id,
    userId,
    email,
    tenantId: profileData.tenantId,
  });

  return createdProfile;
}



