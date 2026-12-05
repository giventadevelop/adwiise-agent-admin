import { assertPlatformSuperAdmin } from '@/app/admin/adminAccessServer';
import { fetchPlatformHealthServer } from './ApiServerActions';
import PlatformHealthClient from './PlatformHealthClient';

export const dynamic = 'force-dynamic';

export default async function PlatformHealthPage() {
  await assertPlatformSuperAdmin();
  const rows = await fetchPlatformHealthServer();
  return <PlatformHealthClient initialRows={rows} />;
}
