import { getAppUrl } from '@/lib/env';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminBackButton from '@/components/admin/AdminBackButton';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import TournamentForm from '../../TournamentForm';
import type { TenantTournamentDTO } from '@/types';
import AdminPageShell from '@/components/admin/AdminPageShell';

export default async function EditTournamentPage({
  params,
  searchParams,
}: {
  params: { id: string } | Promise<{ id: string }>;
  searchParams?: { tenant?: string } | Promise<{ tenant?: string }>;
}) {
  const resolvedParams = await Promise.resolve(params);
  const resolvedSearch = typeof searchParams?.then === 'function' ? await searchParams : searchParams;
  const tenantId = resolvedSearch?.tenant?.trim() || undefined;
  const listHref = tenantId ? `/admin/tournaments?tenant=${encodeURIComponent(tenantId)}` : '/admin/tournaments';

  let tournament: TenantTournamentDTO | null = null;
  try {
    const res = await fetch(`${getAppUrl()}/api/proxy/tenant-tournaments/${resolvedParams.id}`, { cache: 'no-store' });
    if (res.ok) tournament = await res.json();
  } catch (error) {
    console.error('[EditTournament] fetch failed', error);
  }

  return (
    <AdminPageShell maxWidth="7xl">
      <div className="w-full px-4 mb-6">
        <AdminNavigation />
      </div>
      <div className="max-w-4xl mx-auto px-4 pb-16 space-y-6">
        <AdminBreadcrumb
          accent="indigo-violet"
          className="mb-2"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            { label: 'Tournaments', href: listHref, tone: 'sky' },
            {
              label: tournament?.shortLabel || tournament?.title || `Tournament #${resolvedParams.id}`,
              tone: 'violet',
            },
          ]}
        />
        <AdminPageHero
          tone="violet-fuchsia"
          className="mb-0"
          title="Edit tournament"
          description={
            tournament
              ? `Update details, dates, and display options for ${tournament.title || tournament.shortLabel}.`
              : 'The requested tournament record could not be found.'
          }
          badges={[
            { label: 'Sports', tone: 'violet', uppercase: true },
            { label: `ID #${resolvedParams.id}`, tone: 'indigo' },
            ...(tournament?.status ? [{ label: tournament.status, tone: 'teal' as const }] : []),
          ]}
          actions={<AdminBackButton href={listHref} label="Back to tournaments" />}
        />
        {tournament ? (
          <AdminViewSectionCard
            title="Tournament details"
            subtitle="Modify fields below and save your changes."
            tone={ADMIN_VIEW_TONES.indigo}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            }
          >
            <TournamentForm initial={tournament} tenantId={tenantId || tournament.tenantId} listHref={listHref} />
          </AdminViewSectionCard>
        ) : (
          <AdminViewSectionCard
            title="Tournament not found"
            tone={ADMIN_VIEW_TONES.amber}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            }
          >
            <p className="text-sm text-amber-900">Tournament not found.</p>
          </AdminViewSectionCard>
        )}
      </div>
    </AdminPageShell>
  );
}
