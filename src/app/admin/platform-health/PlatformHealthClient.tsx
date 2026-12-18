'use client';

import { useMemo, useState, useTransition } from 'react';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import type { HealthStatus } from './catalog';
import { fetchPlatformHealthServer, type HealthRow } from './ApiServerActions';

const FILTERS: Array<{ id: 'all' | HealthStatus; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'healthy', label: 'Healthy' },
  { id: 'failed', label: 'Failed' },
  { id: 'not_running', label: 'Not running' },
];

const STATUS_LABEL: Record<HealthStatus, string> = {
  healthy: 'Healthy',
  failed: 'Failed',
  not_running: 'Not running',
  unknown: 'Check unavailable',
};

const STATUS_CLASS: Record<HealthStatus, string> = {
  healthy: 'bg-emerald-100 text-emerald-800',
  failed: 'bg-red-100 text-red-800',
  not_running: 'bg-amber-100 text-amber-800',
  unknown: 'bg-violet-100 text-violet-800',
};

const PAGE_SIZE = 8;

function kindLabel(kind: HealthRow['kind']): string {
  if (kind === 'amplify') return 'Amplify';
  if (kind === 'backend') return 'Backend';
  if (kind === 'batch') return 'Batch jobs';
  return 'AI engine';
}

/** Name, URLs, kind, env — what operators mean when typing "adwiise" or "hub". */
function rowIdentitySearchText(row: HealthRow): string {
  return [
    row.name,
    row.environment,
    row.kind,
    kindLabel(row.kind),
    row.region,
    row.publicUrl,
    row.healthUrl,
    row.status,
    STATUS_LABEL[row.status],
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

/**
 * Connection/resources/probe text. Shared Amplify boilerplate often includes
 * "adwiise" (shared API/RDS) on every site row — prefer identity matches first.
 */
function rowDetailSearchText(row: HealthRow): string {
  return [row.connectionDetail, row.resources.join(' '), row.probeDetail, row.awsDetail]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function rowMatchesQuery(row: HealthRow, needle: string): boolean {
  if (!needle) return true;
  return (
    rowIdentitySearchText(row).includes(needle) || rowDetailSearchText(row).includes(needle)
  );
}

export default function PlatformHealthClient({ initialRows }: { initialRows: HealthRow[] }) {
  const [rows, setRows] = useState(initialRows);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('all');
  const [page, setPage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const counts = useMemo(() => {
    return rows.reduce(
      (totals, row) => {
        totals[row.status] += 1;
        return totals;
      },
      { healthy: 0, failed: 0, not_running: 0, unknown: 0 },
    );
  }, [rows]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const statusFiltered =
      filter === 'all' ? rows : rows.filter((row) => row.status === filter);

    if (!needle) return statusFiltered;

    // Prefer identity hits so "adwiise" narrows to hub (name/URL), not every
    // Amplify row that shares the prod API/RDS boilerplate in resources.
    const identityHits = statusFiltered.filter((row) =>
      rowIdentitySearchText(row).includes(needle),
    );
    if (identityHits.length > 0) return identityHits;

    return statusFiltered.filter((row) => rowMatchesQuery(row, needle));
  }, [rows, query, filter]);

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = visible.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);
  const startItem = visible.length > 0 ? safePage * PAGE_SIZE + 1 : 0;
  const endItem = visible.length > 0 ? safePage * PAGE_SIZE + pageRows.length : 0;
  const checkedAt = rows[0]?.checkedAt;

  function chooseFilter(next: HealthStatus) {
    setFilter((current) => (current === next ? 'all' : next));
    setPage(0);
  }

  function refresh() {
    setError(null);
    startTransition(async () => {
      try {
        const next = await fetchPlatformHealthServer();
        setRows(next);
        setPage(0);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not refresh health checks');
      }
    });
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-10 space-y-6">
      <AdminBreadcrumb
        accent="emerald-teal"
        className="mb-2"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          {
            label: 'Platform health',
            tone: 'emerald',
            icon: (
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            ),
          },
        ]}
      />

      <AdminPageHero
        tone="emerald-teal"
        className="mb-0"
        title="Platform health"
        description={
          <>
            Every Amplify app in us-east-2, plus the Adwiise Agent service, batch jobs, and the AI engine in Dev and Prod.
            {checkedAt ? ` Last check ${new Date(checkedAt).toLocaleString()}.` : ''}
          </>
        }
        badges={[
          { label: 'Operations', tone: 'emerald', uppercase: true },
          { label: 'Super admin only', tone: 'amber' },
          { label: `${rows.length} service${rows.length === 1 ? '' : 's'}`, tone: 'teal' },
        ]}
        actions={
          <>
            <AdminBackButton href="/admin" label="Back to Admin" />
            <button
              type="button"
              onClick={refresh}
              disabled={pending}
              className="flex-shrink-0 h-14 px-6 rounded-xl bg-teal-100 hover:bg-teal-200 flex items-center justify-center gap-3 text-teal-800 font-semibold transition-all duration-300 hover:scale-105 disabled:opacity-60 disabled:hover:scale-100"
              title="Refresh health checks"
              aria-label="Refresh health checks"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-teal-200 flex items-center justify-center">
                <svg className={`w-6 h-6 text-teal-700 ${pending ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </div>
              <span>{pending ? 'Checking…' : 'Refresh'}</span>
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <CountCard label="Healthy" value={counts.healthy} className="bg-emerald-50 text-emerald-800 border-2 border-emerald-200" active={filter === 'healthy'} onClick={() => chooseFilter('healthy')} />
        <CountCard label="Failed" value={counts.failed} className="bg-red-50 text-red-800 border-2 border-red-200" active={filter === 'failed'} onClick={() => chooseFilter('failed')} />
        <CountCard label="Not running" value={counts.not_running} className="bg-amber-50 text-amber-800 border-2 border-amber-200" active={filter === 'not_running'} onClick={() => chooseFilter('not_running')} />
        <CountCard label="Check unavailable" value={counts.unknown} className="bg-violet-50 text-violet-800 border-2 border-violet-200" active={filter === 'unknown'} onClick={() => chooseFilter('unknown')} />
      </div>

      <AdminViewSectionCard
        title="Filter services"
        subtitle="Search by name, domain, region, database, bucket, or status."
        tone={ADMIN_VIEW_TONES.sky}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        }
      >
      <div className="flex flex-col md:flex-row gap-3">
        <input
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setPage(0);
          }}
          placeholder="Search name, domain, region, database, bucket, or status"
          aria-label="Search apps"
          className="flex-1 border border-gray-300 rounded-xl px-4 py-3"
        />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Status filter">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setFilter(item.id);
                setPage(0);
              }}
              className={`px-4 py-2 rounded-lg font-semibold ${filter === item.id ? 'bg-indigo-600 text-white' : 'bg-indigo-50 text-indigo-800 hover:bg-indigo-100'}`}
              aria-pressed={filter === item.id}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      </AdminViewSectionCard>

      {error && <p className="text-red-700 bg-red-50 border border-red-200 rounded-xl p-4 text-sm">{error}</p>}

      <AdminViewSectionCard
        title="Service status"
        subtitle={`Showing ${visible.length} matching service${visible.length === 1 ? '' : 's'}.`}
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01" />
          </svg>
        }
      >

      <div className="overflow-x-auto border border-gray-200 rounded-xl">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-left text-gray-700">
            <tr>
              <th className="px-4 py-3 font-semibold">App</th>
              <th className="px-4 py-3 font-semibold">Environment</th>
              <th className="px-4 py-3 font-semibold">Kind</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Region</th>
              <th className="px-4 py-3 font-semibold">Links</th>
              <th className="px-4 py-3 font-semibold">Where it runs</th>
              <th className="px-4 py-3 font-semibold">Check</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-gray-600">
                  No apps match this search.
                </td>
              </tr>
            ) : (
              pageRows.map((row) => (
                <tr key={row.id} className="border-t border-gray-100 align-top">
                  <td className="px-4 py-3 font-medium text-gray-900">{row.name}</td>
                  <td className="px-4 py-3 uppercase">{row.environment}</td>
                  <td className="px-4 py-3">{kindLabel(row.kind)}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex px-2 py-1 rounded-lg font-semibold ${STATUS_CLASS[row.status]}`}>
                      {STATUS_LABEL[row.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3">{row.region}</td>
                  <td className="px-4 py-3 space-y-1">
                    {row.publicUrl && (
                      <a className="block text-indigo-700 underline" href={row.publicUrl} target="_blank" rel="noopener noreferrer">
                        Public URL
                      </a>
                    )}
                    {row.healthUrl && (
                      <a className="block text-indigo-700 underline" href={row.healthUrl} target="_blank" rel="noopener noreferrer">
                        Health URL
                      </a>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-700 max-w-sm">
                    <div className="font-medium text-gray-900">{row.connectionDetail}</div>
                    <ul className="mt-1 list-disc pl-4 space-y-1">
                      {row.resources.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </td>
                  <td className="px-4 py-3 text-gray-700 max-w-xs">
                    <div>{row.probeDetail}</div>
                    <div className="mt-1">{row.awsDetail}</div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-8">
        <div className="flex justify-between items-center">
          <button
            onClick={() => setPage(safePage - 1)}
            disabled={safePage === 0 || pending}
            className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md"
            title="Previous Page"
            aria-label="Previous Page"
            type="button"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
            </svg>
            <span>Previous</span>
          </button>
          <div className="px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
            <span className="text-sm font-bold text-blue-700">
              Page <span className="text-blue-600">{safePage + 1}</span> of <span className="text-blue-600">{totalPages}</span>
            </span>
          </div>
          <button
            onClick={() => setPage(safePage + 1)}
            disabled={safePage >= totalPages - 1 || pending}
            className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md"
            title="Next Page"
            aria-label="Next Page"
            type="button"
          >
            <span>Next</span>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
        <div className="text-center mt-3">
          {visible.length > 0 ? (
            <div className="inline-flex items-center px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
              <span className="text-sm text-gray-700">
                Showing <span className="font-bold text-blue-600">{startItem}</span> to <span className="font-bold text-blue-600">{endItem}</span> of <span className="font-bold text-blue-600">{visible.length}</span> apps
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
              <span className="text-sm font-medium text-orange-700">No apps found</span>
            </div>
          )}
        </div>
      </div>
      </AdminViewSectionCard>
    </div>
  );
}

function CountCard({
  label,
  value,
  className,
  active,
  onClick,
}: {
  label: string;
  value: number;
  className: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-xl px-4 py-3 text-left ${className} ${active ? 'ring-2 ring-offset-2 ring-indigo-500' : ''}`}
    >
      <div className="text-2xl font-semibold">{value}</div>
      <div className="text-sm font-medium">{label}</div>
    </button>
  );
}
