import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { cookies } from 'next/headers';
import { getCurrentAdminAccess } from '@/app/admin/adminAccessServer';
import { isTenantIdAllowed } from '@/lib/adminTenantAccess';
import {
  ADMIN_SESSION_ALL_TENANTS,
  ADMIN_SESSION_TENANT_COOKIE,
  isAdminSessionAllTenants,
} from '@/lib/adminSessionTenant';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure: process.env.NODE_ENV === 'production',
  };
}

type Body = {
  tenantId?: string;
};

/**
 * POST /api/admin/session-tenant
 * Persist which tenant (or all tenants) this admin works on for the browser session.
 * Used instead of a Server Action so Amplify deploys do not leave stale action IDs
 * on open admin tabs ("Server Action was not found on the server").
 */
export async function POST(request: Request) {
  try {
    const authResult = await auth();
    const userId = authResult?.userId || null;
    if (!userId) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }

    const access = await getCurrentAdminAccess();
    if (!access.isAdmin) {
      return NextResponse.json({ ok: false, error: 'Admin access required' }, { status: 403 });
    }

    let body: Body = {};
    try {
      body = (await request.json()) as Body;
    } catch {
      return NextResponse.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 });
    }

    const trimmed = typeof body.tenantId === 'string' ? body.tenantId.trim() : '';
    if (!trimmed) {
      return NextResponse.json({ ok: false, error: 'tenantId is required' }, { status: 400 });
    }

    const store = await cookies();

    if (isAdminSessionAllTenants(trimmed)) {
      if (!access.canQueryAllTenants) {
        return NextResponse.json(
          { ok: false, error: 'Only a platform super admin can work across all tenants.' },
          { status: 403 },
        );
      }
      store.set(ADMIN_SESSION_TENANT_COOKIE, ADMIN_SESSION_ALL_TENANTS, cookieOptions());
      return NextResponse.json({ ok: true, tenantId: null, allTenants: true });
    }

    if (!isTenantIdAllowed(access, trimmed)) {
      return NextResponse.json(
        { ok: false, error: 'That tenant is not mapped to your admin account.' },
        { status: 403 },
      );
    }

    const previous = store.get(ADMIN_SESSION_TENANT_COOKIE)?.value?.trim() || null;
    store.set(ADMIN_SESSION_TENANT_COOKIE, trimmed, cookieOptions());
    return NextResponse.json({ ok: true, tenantId: trimmed, allTenants: false, changed: previous !== trimmed });
  } catch (err) {
    console.error('[admin/session-tenant] POST failed:', err);
    return NextResponse.json(
      { ok: false, error: 'Internal server error', details: String(err) },
      { status: 500 },
    );
  }
}
