import { fetchGalleryCategoriesServer } from './ApiServerActions';
import GalleryCategoriesClient from './GalleryCategoriesClient';
import AdminNavigation from '@/components/AdminNavigation';
import AdminPageShell from '@/components/admin/AdminPageShell';
import { effectiveTenantId } from '@/lib/env';

type CategoriesSearchParams = { [key: string]: string | string[] | undefined };

export default async function GalleryCategoriesPage({
  searchParams,
}: {
  searchParams?: Promise<CategoriesSearchParams> | CategoriesSearchParams;
}) {
  const resolvedSearchParams: CategoriesSearchParams = await Promise.resolve(searchParams ?? {});
  const tenantParam =
    typeof resolvedSearchParams.tenant === 'string' ? resolvedSearchParams.tenant : undefined;
  const tenantOverride = effectiveTenantId(tenantParam);

  const categories = await fetchGalleryCategoriesServer(tenantOverride, {
    includeInactive: true,
  });

  return (
    <AdminPageShell maxWidth="7xl">
      <AdminNavigation currentPage="gallery-categories" />
      <GalleryCategoriesClient initialCategories={categories} />
    </AdminPageShell>
  );
}
