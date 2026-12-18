import { appendAdminTenantFilter, scopedAdminTenantId } from '@/app/admin/adminAccessServer';
import { getAppUrl } from '@/lib/env';
import AdminNavigation from '@/components/AdminNavigation';
import AdminTenantFilterBar from '@/components/admin/AdminTenantFilterBar';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminBackButton from '@/components/admin/AdminBackButton';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import DeleteTournamentButton from './DeleteTournamentButton';
import TournamentListFilters from './TournamentListFilters';
import { fetchTenantSiteTypeServer } from './ApiServerActions';
import type { TenantTournamentDTO } from '@/types';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';

function one(value: string | string[] | undefined) {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function toInt(v: string | undefined, d: number) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : d;
}

export default async function AdminTournamentsPage({
  searchParams,
}: {
  searchParams?: { [k: string]: string | string[] | undefined } | Promise<{ [k: string]: string | string[] | undefined }>;
}) {
  const resolved = typeof searchParams?.then === 'function' ? await searchParams : searchParams;
  const page = toInt(typeof resolved?.page === 'string' ? resolved.page : undefined, 0);
  const size = toInt(typeof resolved?.size === 'string' ? resolved.size : undefined, 20);
  const requestedTenant = one(resolved?.tenant);
  const title = one(resolved?.title);
  const label = one(resolved?.label);
  const year = one(resolved?.year);
  const header = one(resolved?.header);
  const status = one(resolved?.status);
  const published = one(resolved?.published);
  const tenantId = (await scopedAdminTenantId(requestedTenant)) || requestedTenant;
  const siteType = tenantId ? await fetchTenantSiteTypeServer(tenantId) : null;
  const sports = siteType === 'SPORTS_TEAM';

  let rows: TenantTournamentDTO[] = [];
  if (sports && tenantId) {
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('size', String(size));
      params.set('sort', 'id,desc');
      if (title) params.set('title.contains', title);
      if (label) params.set('shortLabel.contains', label);
      if (year && /^\d{4}$/.test(year)) params.set('editionYear.equals', year);
      if (status === 'UPCOMING' || status === 'IN_PROGRESS' || status === 'COMPLETED') {
        params.set('status.equals', status);
      }
      if (header === 'yes' || header === 'no') params.set('showInHeader.equals', header === 'yes' ? 'true' : 'false');
      if (published === 'yes' || published === 'no') params.set('isPublished.equals', published === 'yes' ? 'true' : 'false');
      await appendAdminTenantFilter(params, tenantId);
      const res = await fetch(`${getAppUrl()}/api/proxy/tenant-tournaments?${params.toString()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        rows = Array.isArray(data) ? data : Array.isArray(data?.content) ? data.content : [];
      }
    } catch (error) {
      console.error('[AdminTournaments] fetch failed', error);
    }
  }

  const tenantQuery = tenantId ? `?tenant=${encodeURIComponent(tenantId)}` : '';

  return (
    <AdminPageShell maxWidth="7xl">
      <div className="w-full px-2 sm:px-3 md:px-4 lg:px-6 xl:px-8 mb-6">
        <AdminNavigation />
      </div>
      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 space-y-6">
        <AdminBreadcrumb
          accent="indigo-teal"
          className="mb-2"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            {
              label: 'Tournaments',
              tone: 'teal',
              icon: (
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 21h8m-4-4v4m-5-9a5 5 0 0010 0V5H7v7zm-3-5h3m10 0h3a2 2 0 01-2 4h-1M4 7a2 2 0 002 4h1" />
                </svg>
              ),
            },
          ]}
        />

        <AdminPageHero
          tone="indigo-teal"
          className="mb-0"
          title="Tournaments"
          description="Manage sports team tournaments, edition years, header menu visibility, and publishing status."
          badges={[
            { label: 'Sports', tone: 'indigo', uppercase: true },
            ...(tenantId
              ? [
                  {
                    label: sports ? 'Sports site' : siteType || 'Non-sports site',
                    tone: (sports ? 'emerald' : 'amber') as 'emerald' | 'amber',
                  },
                ]
              : []),
            ...(sports ? [{ label: `${rows.length} shown`, tone: 'teal' as const }] : []),
          ]}
          actions={
            <>
              <AdminBackButton href="/admin" label="Back to Admin" />
              {sports && (
                <a
                  href={`/admin/tournaments/new${tenantQuery}`}
                  className="inline-flex flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 items-center justify-center gap-3 px-6 transition-all duration-300 hover:scale-105"
                  title="New tournament"
                  aria-label="New tournament"
                >
                  <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                    <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                  </div>
                  <span className="font-semibold text-blue-700">New tournament</span>
                </a>
              )}
            </>
          }
        />

        <AdminViewSectionCard
          title="Tenant & filters"
          subtitle="Select an organization and narrow tournaments by title, year, or status."
          tone={ADMIN_VIEW_TONES.sky}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
          }
        >
          <AdminTenantFilterBar />
          {sports && tenantId && (
            <TournamentListFilters
              tenantId={tenantId}
              title={title}
              label={label}
              year={year}
              header={header}
              status={status}
              published={published}
            />
          )}
        </AdminViewSectionCard>

        {!tenantId && (
          <AdminViewSectionCard
            title="Select a tenant"
            tone={ADMIN_VIEW_TONES.amber}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          >
            <p className="text-sm text-amber-900">Select a tenant to manage tournaments.</p>
          </AdminViewSectionCard>
        )}
        {tenantId && !sports && (
          <AdminViewSectionCard
            title="Sports team sites only"
            tone={ADMIN_VIEW_TONES.amber}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            }
          >
            <p className="text-sm text-amber-900">
              Tournaments are available for sports team sites. This tenant is {siteType || 'not a sports team'}.
            </p>
          </AdminViewSectionCard>
        )}
        {sports && (
          <AdminViewSectionCard
            title="Tournaments directory"
            subtitle="Edit or remove tournaments for the selected tenant."
            tone={ADMIN_VIEW_TONES.indigo}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
              </svg>
            }
          >
            <AdminMobileCardList>
              {rows.length > 0 ? (
                rows.map((row) => (
                  <article
                    key={row.id}
                    className="rounded-xl border-2 border-indigo-200 bg-white shadow-sm p-4"
                  >
                    <h3 className="text-base font-bold text-gray-900 break-words mb-1">
                      {row.shortLabel || row.title || 'Untitled'}
                    </h3>
                    <p className="text-sm text-gray-600 break-words mb-3">{row.title}</p>
                    <dl className="grid grid-cols-2 gap-2 text-sm text-gray-700 mb-4">
                      <div>
                        <dt className="text-xs font-semibold text-indigo-800 uppercase">Year</dt>
                        <dd>{row.editionYear ?? '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold text-indigo-800 uppercase">Status</dt>
                        <dd>{row.status || '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold text-indigo-800 uppercase">In menu</dt>
                        <dd>{row.showInHeader ? 'Yes' : 'No'}</dd>
                      </div>
                    </dl>
                    <div className="flex flex-wrap gap-2">
                      <AdminLabeledIconButton
                        label="Edit"
                        intent="edit"
                        size="sm"
                        href={`/admin/tournaments/${row.id}/edit${tenantQuery}`}
                      />
                      {row.id != null && (
                        <DeleteTournamentButton id={row.id} label={row.shortLabel || row.title} tenantId={tenantId} />
                      )}
                    </div>
                  </article>
                ))
              ) : (
                <div className="rounded-xl border-2 border-indigo-200 bg-white p-6 text-center text-indigo-700">
                  No tournaments yet.
                </div>
              )}
            </AdminMobileCardList>
            <div className="hidden md:block bg-white shadow-md rounded-lg overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-300">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Menu label</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Title</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Year</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">In menu</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-t">
                      <td className="px-4 py-3 text-sm font-medium">{row.shortLabel}</td>
                      <td className="px-4 py-3 text-sm">{row.title}</td>
                      <td className="px-4 py-3 text-sm">{row.editionYear ?? ''}</td>
                      <td className="px-4 py-3 text-sm">{row.status}</td>
                      <td className="px-4 py-3 text-sm">{row.showInHeader ? 'Yes' : 'No'}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap gap-2 justify-end">
                          <AdminLabeledIconButton
                            label="Edit"
                            intent="edit"
                            size="sm"
                            href={`/admin/tournaments/${row.id}/edit${tenantQuery}`}
                          />
                          {row.id != null && (
                            <DeleteTournamentButton id={row.id} label={row.shortLabel || row.title} tenantId={tenantId} />
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-sm text-gray-500 text-center">
                        No tournaments yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </AdminViewSectionCard>
        )}
      </div>
    </AdminPageShell>
  );
}
