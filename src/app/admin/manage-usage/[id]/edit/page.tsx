import { notFound } from 'next/navigation';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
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

  return (
    <div className="max-w-6xl min-[1440px]:max-w-[90rem] min-[1920px]:max-w-[105rem] min-[2560px]:max-w-[120rem] mx-auto px-[clamp(0.75rem,1.5vw,1.25rem)] py-8">
      <AdminNavigation
        tenantId={profile.tenantId}
        contextLine="Edit one user profile. Roles are stored on this profile via user_profile_access_role — not as extra profile rows."
      />
      <div className="mb-6 space-y-2">
        <div className="flex flex-wrap items-center gap-4">
          <AdminBackButton href="/admin/manage-usage" label="Back to Manage Usage" />
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
            Edit user
            {profile.firstName || profile.lastName
              ? `: ${[profile.firstName, profile.lastName].filter(Boolean).join(' ')}`
              : ''}
          </h1>
        </div>
        <p className="text-sm text-gray-600 pl-0 sm:pl-1">
          {profile.email ? <span>{profile.email}</span> : <span className="italic text-gray-400">No email</span>}
          <span className="text-gray-400"> · </span>
          Profile #{profile.id}
          <span className="text-gray-400"> · </span>
          Tenant <span className="font-mono text-gray-800">{profile.tenantId || 'N/A'}</span>
        </p>
      </div>
      <UserProfileEditClient
        profile={profile}
        roleOptions={roles}
        isPlatformSuperAdmin={access.isPlatformSuperAdmin}
        tenantIdOptions={tenantIdOptions}
      />
    </div>
  );
}
