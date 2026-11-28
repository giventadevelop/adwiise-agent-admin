'use client';

import { useState } from 'react';
import Link from 'next/link';
import AdminTableActionButtons from '@/components/admin/AdminTableActionButtons';
import BillingPagination from '@/app/admin/platform-billing/BillingPagination';
import { useAdminHoverTooltip } from '@/lib/admin/useAdminHoverTooltip';
import { searchRepositoryDirectory, type RepositoryDirectoryPage, type RepositoryDirectoryRow } from './ApiServerActions';
import RepositoryDetailsTooltip from './RepositoryDetailsTooltip';

export default function RepositoryDirectoryClient({ initial }: { initial: RepositoryDirectoryPage }) {
  const [query, setQuery] = useState('');
  const [applied, setApplied] = useState('');
  const [result, setResult] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const {
    item: tooltipRow,
    anchorRect: tooltipAnchor,
    handleMouseEnter: handleTooltipEnter,
    handleMouseLeave: handleTooltipLeave,
    cancelClose: cancelTooltipClose,
    scheduleClose: scheduleTooltipClose,
    close: closeTooltip,
  } = useAdminHoverTooltip<RepositoryDirectoryRow>();

  async function load(nextQuery: string, page: number) {
    setLoading(true);
    setError('');
    try {
      const next = await searchRepositoryDirectory(nextQuery, page);
      setResult(next);
      setApplied(nextQuery);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The repository list could not be loaded.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <form
        className="mb-6 flex flex-col gap-3 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          void load(query, 0);
        }}
      >
        <label className="sr-only" htmlFor="repository-search">Search repositories</label>
        <input
          id="repository-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by folder, organization, tenant ID, or repository URL"
          className="h-12 flex-1 rounded-xl border border-gray-400 px-4 text-base focus:border-blue-500 focus:ring-blue-500"
        />
        <button
          type="submit"
          className="h-12 rounded-xl bg-violet-100 px-6 font-semibold text-violet-800 hover:bg-violet-200"
        >
          Search
        </button>
      </form>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-gradient-to-r from-pink-100 via-violet-100 to-cyan-100 text-violet-950">
            <tr>
              <th className="px-4 py-3 font-semibold">Actions</th>
              <th className="px-4 py-3 font-semibold">Organization</th>
              <th className="px-4 py-3 font-semibold">Tenant ID</th>
              <th className="px-4 py-3 font-semibold">Repository URL</th>
              <th className="px-4 py-3 font-semibold">Local folder</th>
            </tr>
          </thead>
          <tbody>
            {result.rows.length === 0 ? (
              <tr>
                <td className="px-4 py-6 text-gray-600" colSpan={5}>
                  {loading ? 'Loading repositories…' : 'No repositories match this search.'}
                </td>
              </tr>
            ) : (
              result.rows.map((row) => (
                <tr key={row.id} className="border-t border-gray-100 align-middle">
                  <td className="px-4 py-3">
                    <AdminTableActionButtons
                      viewHref={`/admin/tenant-management/settings/${row.id}`}
                      editHref={`/admin/tenant-management/settings/${row.id}/edit`}
                      viewTitle={`View settings for ${row.tenantId}`}
                      editTitle={`Edit repository for ${row.tenantId}`}
                    />
                  </td>
                  <td
                    className="cursor-help px-4 py-3"
                    onMouseEnter={(event) => handleTooltipEnter(row, event)}
                    onMouseLeave={handleTooltipLeave}
                    title="Hover for full repository details"
                  >
                    <div className="font-semibold text-gray-900">{row.organizationName || '—'}</div>
                    {row.organizationId ? (
                      <div className="text-xs text-violet-700">Organization #{row.organizationId}</div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 font-mono">
                    <Link
                      href={`/admin/tenant-management/settings/${row.id}`}
                      className="font-semibold text-cyan-800 underline decoration-cyan-400 underline-offset-2 hover:text-cyan-950"
                      title={`Open tenant settings for ${row.tenantId}`}
                    >
                      {row.tenantId}
                    </Link>
                  </td>
                  <td className="px-4 py-3 break-all text-pink-900">{row.repositoryUrl || '—'}</td>
                  <td className="px-4 py-3 break-all font-mono text-emerald-800">{row.repositoryProjectFolder || '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <BillingPagination
        page={result.page}
        totalCount={result.totalCount}
        pageSize={result.pageSize}
        itemLabel="repositories"
        onPage={(page) => {
          void load(applied, page);
        }}
      />
      {tooltipRow && (
        <RepositoryDetailsTooltip
          row={tooltipRow}
          anchorRect={tooltipAnchor}
          serialNumber={
            result.rows.findIndex((row) => row.id === tooltipRow.id) >= 0
              ? result.page * result.pageSize + result.rows.findIndex((row) => row.id === tooltipRow.id) + 1
              : undefined
          }
          onClose={closeTooltip}
          onTooltipMouseEnter={cancelTooltipClose}
          onTooltipMouseLeave={scheduleTooltipClose}
        />
      )}
    </div>
  );
}
