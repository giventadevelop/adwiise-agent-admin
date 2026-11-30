import { cache } from 'react';
import { auth, currentUser } from '@clerk/nextjs/server';
import { getCurrentAdminAccess } from '@/app/admin/adminAccessServer';
import { isTenantIdAllowed } from '@/lib/adminTenantAccess';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl } from '@/lib/env';
import { pickAllUserProfiles } from '@/lib/pickFirstUserProfile';
import type { UserProfileDTO } from '@/types';

/** Access role for the person a personal profile site is about (access_role id 11). */
export const PROFILE_OWNER_ROLE = 'PROFILE_OWNER';

/** Admin paths a profile owner who is not an admin may open. */
export function isProfileOwnerPath(pathname: string): boolean {
  return pathname === '/admin/profile-site' || pathname.startsWith('/admin/profile-site/');
}

function ownerRoleQuery(field: 'userId.equals' | 'email.equals', value: string): URLSearchParams {
  const query = new URLSearchParams();
  query.set(field, value);
  // userRole.in matches any role the profile holds (user_profile_access_role), not only the primary one
  query.append('userRole.in', PROFILE_OWNER_ROLE);
  query.set('size', '50');
  return query;
}

async function listProfiles(query: URLSearchParams): Promise<UserProfileDTO[]> {
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/user-profiles?${query}`, {
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    omitEnvTenantId: true,
  });
  if (!res.ok) return [];
  return pickAllUserProfiles(await res.json());
}

/** Tenant IDs where this Clerk user holds PROFILE_OWNER, looked up by Clerk id and by email. */
export const fetchProfileOwnerTenantIds = cache(async (userId: string, email?: string | null): Promise<string[]> => {
  if (!userId) return [];
  const profiles = await listProfiles(ownerRoleQuery('userId.equals', userId));
  if (email?.trim()) {
    profiles.push(...(await listProfiles(ownerRoleQuery('email.equals', email.trim()))));
  }
  return Array.from(
    new Set(profiles.map((p) => p.tenantId?.trim()).filter((tenantId): tenantId is string => Boolean(tenantId)))
  );
});

/**
 * Server-action guard for the Personal Profile Site page: an admin allowed on the tenant,
 * or a PROFILE_OWNER of that tenant. Throws otherwise.
 */
export async function assertCanEditProfileSite(tenantId: string | null | undefined): Promise<void> {
  const tid = tenantId?.trim();
  if (!tid) throw new Error('Tenant is required');
  const access = await getCurrentAdminAccess();
  if (access.isAdmin && isTenantIdAllowed(access, tid)) return;
  const { userId } = await auth();
  if (!userId) throw new Error('Sign in required');
  let email: string | undefined;
  try {
    email = (await currentUser())?.emailAddresses?.[0]?.emailAddress;
  } catch {
    email = undefined;
  }
  const ownerTenants = await fetchProfileOwnerTenantIds(userId, email);
  if (!ownerTenants.includes(tid)) {
    throw new Error('You cannot edit this profile site');
  }
}
