import { appendAdminTenantFilter } from '@/app/admin/adminAccessServer';
import { getAppUrl, getApiBaseUrl } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { mergeById, searchQueryVariants, slicePage } from '@/lib/admin/mergeContainsResults';
import AdminNavigation from '@/components/AdminNavigation';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import {
  AdminViewSectionCard,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import AdminTenantFilterBar from '@/components/admin/AdminTenantFilterBar';
import AdminFilterToolbar from '@/components/admin/AdminFilterToolbar';
import FocusGroupSearchField from './FocusGroupSearchField';
import FocusGroupRowActions from './FocusGroupRowActions';

function toInt(v: string | undefined, d: number) {
  const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : d;
}

export default async function AdminFocusGroupsPage({ searchParams }: { searchParams?: { [k: string]: string | string[] | undefined } | Promise<{ [k: string]: string | string[] | undefined }> }) {
  // Await searchParams if it's a promise (Next.js 15+ requirement)
  const resolvedSearchParams = typeof searchParams?.then === 'function' ? await searchParams : searchParams;

  const baseUrl = getAppUrl();
  const page = toInt(typeof resolvedSearchParams?.page === 'string' ? resolvedSearchParams?.page : undefined, 0);
  const size = toInt(typeof resolvedSearchParams?.size === 'string' ? resolvedSearchParams?.size : undefined, 10);
  const sort = typeof resolvedSearchParams?.sort === 'string' ? resolvedSearchParams?.sort : 'createdAt,desc';
  const tenantId =
    typeof resolvedSearchParams?.tenant === 'string' && resolvedSearchParams.tenant.trim()
      ? resolvedSearchParams.tenant.trim()
      : undefined;
  const q = typeof resolvedSearchParams?.q === 'string' ? resolvedSearchParams.q.trim() : '';

  let groups: any[] = [];
  let total = 0;
  try {
    if (q) {
      const fields = ['name.contains', 'slug.contains', 'description.contains', 'ocrText.contains', 'searchText.contains'];
      const settled = await Promise.allSettled(
        searchQueryVariants(q).flatMap((variant) =>
          fields.map(async (field) => {
            const params = new URLSearchParams();
            params.set('page', '0');
            params.set('size', '200');
            params.set('sort', sort);
            params.append(field, variant);
            await appendAdminTenantFilter(params, tenantId);
            const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/focus-groups?${params.toString()}`, {
              cache: 'no-store',
            });
            if (!res.ok) throw new Error(res.statusText);
            const data = await res.json();
            if (Array.isArray(data)) return data;
            if (Array.isArray(data?.content)) return data.content;
            return [];
          }),
        ),
      );
      const merged = slicePage(
        mergeById(
          settled
            .filter((result): result is PromiseFulfilledResult<any[]> => result.status === 'fulfilled')
            .map((result) => result.value),
        ),
        page,
        size,
      );
      groups = merged.data;
      total = merged.totalCount;
    } else {
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('size', String(size));
    params.set('sort', sort);
    await appendAdminTenantFilter(params, tenantId);
    const url = `${baseUrl}/api/proxy/focus-groups?${params.toString()}`;
    console.log('[FocusGroups] Fetching from:', url);

    const res = await fetch(url, { cache: 'no-store' });
    console.log('[FocusGroups] Response status:', res.status, res.statusText);

    if (res.ok) {
      const data = await res.json();
      console.log('[FocusGroups] Response data type:', typeof data, 'Is array:', Array.isArray(data), 'Has content:', data?.content);

      // Handle different response formats:
      // 1. Direct array
      // 2. Paginated response with content array (Spring Data REST)
      // 3. Single object (wrap in array)
      if (Array.isArray(data)) {
        groups = data;
        console.log('[FocusGroups] Using direct array format, count:', groups.length);
      } else if (data && typeof data === 'object' && Array.isArray(data.content)) {
        // Spring Data REST paginated response
        groups = data.content;
        console.log('[FocusGroups] Using paginated content array format, count:', groups.length);
      } else if (data && typeof data === 'object' && data.id) {
        // Single object - wrap in array
        groups = [data];
        console.log('[FocusGroups] Using single object format, wrapped in array');
      } else {
        groups = [];
        console.log('[FocusGroups] Unknown format, defaulting to empty array');
      }

      // Get total count from header (preferred) or from response
      const totalCountHeader = res.headers.get('x-total-count') || res.headers.get('X-Total-Count');
      if (totalCountHeader) {
        total = Number(totalCountHeader);
        console.log('[FocusGroups] Total from header:', total);
      } else if (data && typeof data === 'object' && typeof data.totalElements === 'number') {
        // Spring Data REST paginated response total
        total = data.totalElements;
        console.log('[FocusGroups] Total from totalElements:', total);
      } else {
        total = groups.length;
        console.log('[FocusGroups] Total from groups length:', total);
      }

      console.log('[FocusGroups] Final result - groups:', groups.length, 'total:', total);
    } else {
      const errorText = await res.text();
      console.error('[FocusGroups] API error:', res.status, errorText);
    }
    }
  } catch (err) {
    console.error('[FocusGroups] Error fetching focus groups:', err);
  }

  const tenantQuery = tenantId ? `&tenant=${encodeURIComponent(tenantId)}` : '';
  const newGroupHref = tenantId
    ? `/admin/focus-groups/new?tenant=${encodeURIComponent(tenantId)}`
    : '/admin/focus-groups/new';

  const totalPages = Math.max(1, Math.ceil((total || 0) / size));
  const isPrevDisabled = page <= 0;
  const isNextDisabled = page + 1 >= totalPages;
  const displayPage = page + 1;
  const startItem = total > 0 ? page * size + 1 : 0;
  const endItem = total > 0 ? page * size + Math.min(size, total - page * size) : 0;
  const qParam = q ? `&q=${encodeURIComponent(q)}` : '';
  const qs = (p: number) => `?page=${p}&size=${size}&sort=${encodeURIComponent(sort)}${tenantQuery}${qParam}`;

  return (
    <AdminPageShell maxWidth="7xl">
      <AdminNavigation contextLine="Focus groups for this tenant." />
      <AdminBreadcrumb
        accent="indigo-violet"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Focus Groups', tone: 'violet' },
        ]}
      />
      <AdminPageHero
        tone="violet-fuchsia"
        badges={[
          { label: 'Community', tone: 'violet', uppercase: true },
          { label: `${total} groups`, tone: 'indigo' },
          ...(tenantId ? [{ label: `Tenant: ${tenantId}`, tone: 'teal' as const }] : []),
        ]}
        title="Manage Focus Groups"
        description="Create and organize community focus groups, manage members, and link associated events."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <AdminBackButton href="/admin" label="Back to Admin" />
            <a href={newGroupHref} className="flex-shrink-0 h-12 sm:h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-2 sm:gap-3 transition-all duration-300 hover:scale-105 px-3 sm:px-6 min-h-[44px]">
              <div className="flex-shrink-0 w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700 text-xs sm:text-sm lg:text-base whitespace-nowrap">New Group</span>
            </a>
          </div>
        }
      />

      <AdminViewSectionCard
        title="Search & Filter"
        subtitle="Filter focus groups by tenant or search by name and slug."
        tone={ADMIN_VIEW_TONES.sky}
        className="mb-6"
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
          </svg>
        }
      >
        <AdminTenantFilterBar />

        <AdminFilterToolbar className="mb-0">
          <form action="/admin/focus-groups" method="get" className="min-w-0">
            {tenantId ? <input type="hidden" name="tenant" value={tenantId} /> : null}
            <input type="hidden" name="sort" value={sort} />
            <input type="hidden" name="size" value={String(size)} />
            <label htmlFor="focus-group-search" className="block text-sm font-medium text-gray-700 mb-1">
              Search
            </label>
            <FocusGroupSearchField initialQuery={q} />
          </form>
        </AdminFilterToolbar>
      </AdminViewSectionCard>

      <AdminViewSectionCard
        title="Focus Groups Directory"
        subtitle={`Showing ${groups.length} of ${total} focus group${total === 1 ? '' : 's'}.`}
        tone={ADMIN_VIEW_TONES.violet}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        }
      >

      {groups.length > 0 ? (
        <AdminMobileCardList>
          {groups.map((g) => (
            <article
              key={g.id}
              className="rounded-xl border-2 border-violet-200 bg-white shadow-sm p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-bold text-gray-900 break-words">{g.name}</h3>
                  <p className="text-sm text-gray-500 font-mono break-all">{g.slug}</p>
                </div>
                {g.isActive ? (
                  <span className="px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800 shrink-0">YES</span>
                ) : (
                  <span className="px-2 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-800 shrink-0">NO</span>
                )}
              </div>
              <FocusGroupRowActions
                id={g.id}
                name={g.name}
                slug={g.slug}
                tenantId={tenantId}
              />
            </article>
          ))}
        </AdminMobileCardList>
      ) : (
        <div className="md:hidden mb-4 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
            <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-sm font-medium text-orange-700">No focus groups found</span>
          </div>
        </div>
      )}

      <div className="hidden md:block bg-white dark:bg-gray-800 shadow-md rounded-lg overflow-hidden">
        <div className="user-table-scroll-container">
          <table className="min-w-full divide-y divide-gray-300 dark:divide-gray-600 border border-gray-300 dark:border-gray-600" style={{ minWidth: '800px', width: '100%' }}>
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider border-b border-r border-gray-300 dark:border-gray-600">Name</th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider border-b border-r border-gray-300 dark:border-gray-600">Slug</th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider border-b border-r border-gray-300 dark:border-gray-600">Active</th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider border-b border-gray-300 dark:border-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-300 dark:divide-gray-600">
              {groups.map((g, index) => (
                <tr key={g.id} className={`${index % 2 === 0 ? 'bg-white dark:bg-gray-800' : 'bg-blue-50 dark:bg-gray-700'} hover:bg-yellow-100 dark:hover:bg-gray-700/50 transition-colors border-b border-gray-300 dark:border-gray-600`}>
                  <td
                    className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-900 dark:text-white border-r border-gray-200 dark:border-gray-600"
                    title={[g.ocrText ? `Image text: ${g.ocrText}` : '', g.searchText ? `Search text: ${g.searchText}` : ''].filter(Boolean).join('\n')}
                  >
                    {g.name}
                  </td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-500 dark:text-gray-400 border-r border-gray-200 dark:border-gray-600">{g.slug}</td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm border-r border-gray-200 dark:border-gray-600">
                    {g.isActive ? (
                      <span className="px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">YES</span>
                    ) : (
                      <span className="px-2 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300">NO</span>
                    )}
                  </td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-right text-sm font-medium">
                    <FocusGroupRowActions
                      id={g.id}
                      name={g.name}
                      slug={g.slug}
                      tenantId={tenantId}
                    />
                  </td>
                </tr>
              ))}
              {groups.length === 0 && (
                <tr>
                  <td className="px-2 sm:px-4 lg:px-6 py-4 text-xs sm:text-sm text-gray-500 dark:text-gray-400 text-center" colSpan={4}>
                    <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
                      <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span className="text-sm font-medium text-orange-700">No focus groups found</span>
                      <span className="text-sm text-orange-600">[No groups match your criteria]</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination Controls - Always visible, matching admin page style */}
      <div className="mt-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
          <a
            href={isPrevDisabled ? '#' : `/admin/focus-groups${qs(page - 1)}`}
            aria-disabled={isPrevDisabled}
            className={`w-full sm:w-auto justify-center px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md min-h-[44px] ${isPrevDisabled ? 'opacity-50 cursor-not-allowed pointer-events-none hover:scale-100' : ''}`}
            title="Previous Page"
            aria-label="Previous Page"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
            </svg>
            <span>Previous</span>
          </a>

          <div className="px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm text-center">
            <span className="text-sm font-bold text-blue-700">
              Page <span className="text-blue-600">{displayPage}</span> of <span className="text-blue-600">{totalPages}</span>
            </span>
          </div>

          <a
            href={isNextDisabled ? '#' : `/admin/focus-groups${qs(page + 1)}`}
            aria-disabled={isNextDisabled}
            className={`w-full sm:w-auto justify-center px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md min-h-[44px] ${isNextDisabled ? 'opacity-50 cursor-not-allowed pointer-events-none hover:scale-100' : ''}`}
            title="Next Page"
            aria-label="Next Page"
          >
            <span>Next</span>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
            </svg>
          </a>
        </div>

        <div className="text-center mt-3">
          {total > 0 ? (
            <div className="inline-flex items-center px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
              <span className="text-sm text-gray-700">
                Showing <span className="font-bold text-blue-600">{startItem}</span> to <span className="font-bold text-blue-600">{endItem}</span> of <span className="font-bold text-blue-600">{total}</span> focus groups
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
              <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="text-sm font-medium text-orange-700">No focus groups found</span>
              <span className="text-sm text-orange-600">[No groups match your criteria]</span>
            </div>
          )}
        </div>
      </div>
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
