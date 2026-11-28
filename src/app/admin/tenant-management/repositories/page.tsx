import AdminBackButton from '@/components/admin/AdminBackButton';
import { assertPlatformSuperAdmin } from '@/app/admin/adminAccessServer';
import { adminPageTopStyle } from '@/lib/admin/adminPageLayout';
import { searchRepositoryDirectory } from './ApiServerActions';
import RepositoryDirectoryClient from './RepositoryDirectoryClient';

export default async function RepositoryDirectoryPage() {
  await assertPlatformSuperAdmin();
  const initial = await searchRepositoryDirectory('', 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8" style={adminPageTopStyle}>
      <div className="mb-6">
        <AdminBackButton href="/admin" label="Back to Admin Dashboard" />
      </div>
      <div className="mb-6 flex items-center gap-4 rounded-2xl border-2 border-pink-300 bg-pink-50 px-5 py-4 shadow-sm">
        <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-xl bg-pink-200">
          <svg className="h-8 w-8 text-pink-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7a2 2 0 012-2h5l2 2h7a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
          </svg>
        </div>
        <div>
          <h1 className="text-3xl font-bold text-pink-900">Repository folders</h1>
          <p className="mt-1 text-pink-800">
            Existing tenant websites, the organization that owns them, the git repository URL, and the local project folder.
          </p>
        </div>
      </div>
      <RepositoryDirectoryClient initial={initial} />
    </div>
  );
}
