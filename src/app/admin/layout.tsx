import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { auth, currentUser } from '@clerk/nextjs/server';
import { isRedirectError } from 'next/dist/client/components/redirect-error';
import { bootstrapUserProfile } from '@/components/ProfileBootstrapperApiServerActions';
import { AdminTenantLayoutClient } from './AdminTenantContext';
import { fetchAdminAccessForClerkUser, resolveSessionTenantForAccess } from './adminAccessServer';
import { fetchRetailProfilesForClerkUser } from './retail/retailServer';
import { fetchProfileOwnerTenantIds, isProfileOwnerPath } from './profile-site/profileOwnerServer';
import { isPlatformOnlyAdminPath } from '@/lib/adminTenantAccess';
import { tenantHasLockedPlatformBilling } from '@/app/admin/platform-billing/ApiServerActions';
import { getTenantSuspension } from '@/lib/tenantSuspension/server';
import DashboardSuspendedNotice from './DashboardSuspendedNotice';

/**
 * Admin Layout - Protects all /admin/* routes
 *
 * This layout ensures that only users with ADMIN or SUPER_ADMIN role can access admin pages.
 * If a user is not authenticated or doesn't have an admin role, they are redirected to the homepage.
 *
 * This prevents the "freezing" issue by redirecting immediately on the server-side
 * before any client components can render.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  try {
    // CRITICAL: Next.js 15+ requires headers() to be awaited before calling auth()
    const headersList = await headers();
    const pathname = headersList.get('x-pathname') || '';

    // Check authentication
    // When user is logged out, auth() returns { userId: null } without throwing
    let userId: string | null = null;
    try {
      // CRITICAL: Call auth() AFTER headers() is awaited to ensure proper async context
      const authResult = await auth();
      userId = authResult?.userId || null;
    } catch (authError) {
      // If auth() throws (e.g., middleware not configured), assume not authenticated
      console.warn('[AdminLayout] Auth check failed, assuming not authenticated:', authError);
      redirect('/');
    }

    // If not authenticated, redirect to homepage immediately
    if (!userId) {
      // Silent redirect for logged-out users (no console warning needed)
      redirect('/');
    }

    let clerkEmail: string | undefined;
    try {
      const u = await currentUser();
      clerkEmail = u?.emailAddresses?.[0]?.emailAddress;
      if (u) {
        await bootstrapUserProfile({
          userId,
          userData: {
            email: clerkEmail,
            firstName: u.firstName || undefined,
            lastName: u.lastName || undefined,
            imageUrl: u.imageUrl || undefined,
          }
        });
      }
    } catch (error) {
      console.error('[AdminLayout] Error bootstrapping user profile (non-fatal):', error);
    }

    // Admin on any tenant profile (hub looks across tenants; satellite is env-scoped)
    let access;
    try {
      access = await fetchAdminAccessForClerkUser(userId, clerkEmail);
    } catch (error) {
      console.error('[AdminLayout] Error resolving admin tenant access:', error);
      redirect('/');
    }

    const retailProfiles = await fetchRetailProfilesForClerkUser(userId, clerkEmail);
    const retailTenantIds = retailProfiles
      .map(profile => profile.tenantId?.trim())
      .filter((tenantId): tenantId is string => Boolean(tenantId));
    const retailOnly = !access.isAdmin && retailTenantIds.length > 0;
    // PROFILE_OWNER: the person a personal profile site is about may edit only that site's profile page.
    const profileOwnerTenantIds =
      access.isAdmin || retailOnly ? [] : await fetchProfileOwnerTenantIds(userId, clerkEmail);
    const profileOwnerOnly = profileOwnerTenantIds.length > 0;
    if (!access.isAdmin && !retailOnly && !profileOwnerOnly) {
      console.warn(
        `[AdminLayout] User ${userId} attempted to access admin route but has no ADMIN/SUPER_ADMIN profile.`
      );
      redirect('/');
    }

    const pathOnlyEarly = pathname.split('?')[0] || '';
    if (
      retailOnly &&
      pathOnlyEarly &&
      pathOnlyEarly !== '/admin/retail' &&
      !pathOnlyEarly.startsWith('/admin/retail/')
    ) {
      const retailTenant = retailTenantIds[0];
      redirect(retailTenant ? `/admin/retail?tenant=${encodeURIComponent(retailTenant)}` : '/admin/retail');
    }

    if (profileOwnerOnly && pathOnlyEarly && !isProfileOwnerPath(pathOnlyEarly)) {
      redirect(`/admin/profile-site?tenant=${encodeURIComponent(profileOwnerTenantIds[0])}`);
    }

    if (isPlatformOnlyAdminPath(pathname) && !access.isPlatformSuperAdmin) {
      redirect('/admin');
    }

    const session = await resolveSessionTenantForAccess(access);
    const pathOnly = pathname.split('?')[0] || '';
    const billingPath = pathOnly === '/admin/billing' || pathOnly.startsWith('/admin/billing/');
    if (!access.isPlatformSuperAdmin && session.tenantId && !billingPath) {
      const locked = await tenantHasLockedPlatformBilling(session.tenantId);
      if (locked) {
        redirect('/admin/billing?reason=locked');
      }
    }
    // Dashboard suspension set by a platform super admin. Super admins are never blocked, and
    // Billing stays open so the tenant can pay. The notice replaces the page, not the admin bar.
    let suspendedDashboardTenantId: string | null = null;
    if (!access.isPlatformSuperAdmin && !billingPath) {
      const retailPath = pathOnly === '/admin/retail' || pathOnly.startsWith('/admin/retail/');
      const queryTenant = retailPath
        ? new URLSearchParams(headersList.get('x-search') || '').get('tenant')?.trim() || ''
        : '';
      const candidates = new Set<string>();
      if (retailOnly) {
        candidates.add(queryTenant && retailTenantIds.includes(queryTenant) ? queryTenant : retailTenantIds[0] || '');
      } else if (profileOwnerOnly) {
        profileOwnerTenantIds.forEach((tenantId) => candidates.add(tenantId));
      } else {
        if (session.tenantId) candidates.add(session.tenantId);
        if (queryTenant && (access.allowedTenantIds.includes(queryTenant) || retailTenantIds.includes(queryTenant))) {
          candidates.add(queryTenant);
        }
      }
      for (const tenantId of candidates) {
        if (!tenantId) continue;
        const suspension = await getTenantSuspension(tenantId);
        if (suspension.dashboard) {
          suspendedDashboardTenantId = tenantId;
          break;
        }
      }
    }

    const isAdminSubpath = pathOnly.startsWith('/admin/') && pathOnly !== '/admin/';
    const needsWorkspacePick =
      !access.canQueryAllTenants &&
      access.allowedTenantIds.length > 1 &&
      !session.tenantId;
    if (needsWorkspacePick && isAdminSubpath) {
      redirect('/admin');
    }

    return (
      <AdminTenantLayoutClient
        showTenantSelector={true}
        isPlatformSuperAdmin={access.isPlatformSuperAdmin}
        canQueryAllTenants={access.canQueryAllTenants}
        allowedTenantIds={Array.from(
          new Set([...access.allowedTenantIds, ...retailTenantIds, ...profileOwnerTenantIds])
        )}
        defaultTenantId={
          session.tenantId ?? access.defaultTenantId ?? retailTenantIds[0] ?? profileOwnerTenantIds[0]
        }
        limitNavToRetail={retailOnly}
      >
        {suspendedDashboardTenantId ? (
          <DashboardSuspendedNotice
            tenantId={suspendedDashboardTenantId}
            canSwitchWorkspace={new Set([...access.allowedTenantIds, ...retailTenantIds]).size > 1}
          />
        ) : (
          children
        )}
      </AdminTenantLayoutClient>
    );
  } catch (error) {
    // CRITICAL: redirect() throws NEXT_REDIRECT — must rethrow or navigation breaks
    if (isRedirectError(error)) {
      throw error;
    }
    // If any unexpected error occurs, redirect to homepage for security
    console.error('[AdminLayout] Unexpected error:', error);
    redirect('/');
  }
}
