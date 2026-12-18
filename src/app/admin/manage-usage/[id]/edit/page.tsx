import { notFound } from 'next/navigation';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import {
  AdminViewSectionCard,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';
import {
  fetchTenantIdOptionsServer,
  fetchUserProfileByIdServer,
} from '../../ApiServerActions';
import { fetchAssignableAccessRoles } from '@/app/admin/access-catalogs/ApiServerActions';
import { getCurrentAdminAccess } from '@/app/admin/adminAccessServer';
import UserProfileEditClient from './UserProfileEditClient';

type PageProps = {
  params: Promise<{ id: string }> | { id: string };
};

export default async function ManageUsageEditUserPage({ params }: PageProps) {
  const resolved = typeof (params as Promise<{ id: string }>).then === 'function'
    ? await (params as Promise<{ id: string }>)
    : (params as { id: string });
  const profileId = Number(resolved.id);
  if (!profileId || Number.isNaN(profileId)) notFound();

  const [profile, access, roleOptions, tenantIdOptions] = await Promise.all([
    fetchUserProfileByIdServer(profileId),
    getCurrentAdminAccess(),
    fetchAssignableAccessRoles().catch(() => []),
    fetchTenantIdOptionsServer().catch(() => []),
  ]);

  if (!profile) notFound();

  const roles = (Array.isArray(roleOptions) ? roleOptions : [])
    .map((r) => ({
      code: String(r.code || ''),
      label: String(r.label || r.code || ''),
    }))
    .filter((r) => r.code);

  const displayName = [profile.firstName, profile.lastName].filter(Boolean).join(' ');

  return (
    <div className="max-w-6xl min-[1440px]:max-w-[90rem] min-[1920px]:max-w-[105rem] min-[2560px]:max-w-[120rem] mx-auto px-[clamp(0.75rem,1.5vw,1.25rem)] py-8">
      <AdminNavigation
        tenantId={profile.tenantId}
        contextLine="Edit one user profile. Roles are stored on this profile via user_profile_access_role — not as extra profile rows."
      />
      <AdminBreadcrumb
        accent="indigo-violet"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Manage Users', href: '/admin/manage-usage', tone: 'indigo' },
          {
            label: displayName || `Profile #${profile.id}`,
            tone: 'violet',
          },
        ]}
      />
      <AdminPageHero
        tone="blue-indigo"
        badges={[
          { label: 'User profile', tone: 'indigo', uppercase: true },
          { label: `Profile #${profile.id}`, tone: 'sky' },
          ...(profile.tenantId ? [{ label: `Tenant: ${profile.tenantId}`, tone: 'teal' as const }] : []),
        ]}
        title={displayName ? `Edit user: ${displayName}` : 'Edit user'}
        description={
          profile.email
            ? `Email: ${profile.email} · Update profile fields, status, and assigned access roles.`
            : 'No email on record · Update profile fields, status, and assigned access roles.'
        }
        actions={
          <AdminBackButton href="/admin/manage-usage" label="Back to Manage Usage" />
        }
      />
      <AdminViewSectionCard
        title="Profile & Access Roles"
        subtitle="Roles are stored on this profile via user_profile_access_role rather than creating extra profile rows."
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        }
      >
        <UserProfileEditClient
          profile={profile}
          roleOptions={roles}
          isPlatformSuperAdmin={access.isPlatformSuperAdmin}
          tenantIdOptions={tenantIdOptions}
        />
      </AdminViewSectionCard>
    </div>
  );
}
