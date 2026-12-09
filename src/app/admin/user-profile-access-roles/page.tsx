import { assertPlatformSuperAdmin } from '@/app/admin/adminAccessServer';
import UserProfileAccessRolesClient from './UserProfileAccessRolesClient';

export const dynamic = 'force-dynamic';

export default async function UserProfileAccessRolesPage() {
  await assertPlatformSuperAdmin();
  return <UserProfileAccessRolesClient />;
}
