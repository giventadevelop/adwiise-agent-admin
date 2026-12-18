import { safeAuth } from '@/lib/safe-auth';
import CompetitionAdminNav from '@/components/admin/competitions/CompetitionAdminNav';
import CompetitionAdminHelpStrip from '@/components/admin/competitions/CompetitionAdminHelpStrip';
import CompetitionResultsEntryGrid from '@/components/admin/competitions/CompetitionResultsEntryGrid';
import AdminPageShell from '@/components/admin/AdminPageShell';
import {
  fetchCompetitionResultsForEventServer,
  fetchCompetitionRegistrationsForEventServer,
  fetchCompetitionsForEventServer,
  fetchCompetitionSettingsForEventServer,
  fetchCompetitionContentBlocksForEventServer,
  reconcileFreeCompetitionRegistrationsServer,
} from '../ApiServerActions';
import { hydrateCompetitionResults, parseResultsPodiumFromBlocks } from '@/lib/competitions/resultsPodium';
import type { EventCompetitionResultDTO } from '@/types';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';

export default async function CompetitionResultsPage(props: {
  params: Promise<{ id: string }> | { id: string };
}) {
  const { userId } = await safeAuth();
  if (!userId) return <div>You must be logged in.</div>;
  const params = typeof props.params.then === 'function' ? await props.params : props.params;
  const eventId = params.id;

  let fetchError: string | null = null;
  let rawResults: EventCompetitionResultDTO[] = [];
  try {
    rawResults = await fetchCompetitionResultsForEventServer(eventId, { throwOnError: true });
  } catch (e: unknown) {
    fetchError = e instanceof Error ? e.message : 'Could not load competition results.';
  }

  const [rawRegistrations, competitions, settings, blocks] = await Promise.all([
    fetchCompetitionRegistrationsForEventServer(eventId),
    fetchCompetitionsForEventServer(eventId),
    fetchCompetitionSettingsForEventServer(eventId),
    fetchCompetitionContentBlocksForEventServer(eventId),
  ]);
  const registrations = await reconcileFreeCompetitionRegistrationsServer(
    eventId,
    rawRegistrations
  );
  const results = hydrateCompetitionResults(rawResults, competitions);
  const podiumDrafts = parseResultsPodiumFromBlocks(blocks);

  return (
    <AdminPageShell maxWidth="7xl">
      <AdminRecordTenantLabel />
      <AdminBreadcrumb
        accent="rose-amber"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Manage Events', href: '/admin/manage-events', tone: 'sky' },
          { label: `Event #${eventId}`, href: `/admin/events/${eventId}`, tone: 'violet' },
          { label: 'Competitions', href: `/admin/events/${eventId}/competitions/list`, tone: 'indigo' },
          { label: 'Results', tone: 'amber' },
        ]}
      />
      <AdminPageHero
        tone="amber-rose"
        title="Competition Results"
        description="Enter, import, and publish judged placements along with winner and submission photos."
        badges={[
          { label: 'Judging', tone: 'amber', uppercase: true },
          { label: `${results.length} ${results.length === 1 ? 'result' : 'results'}`, tone: 'rose' },
          { label: `${competitions.length} contests`, tone: 'orange' },
        ]}
        actions={
          <AdminBackButton href={`/admin/events/${eventId}/competitions/list`} label="Back to Catalog" />
        }
      />
      <CompetitionAdminHelpStrip
        title="Competition results"
        summary="Enter and publish placements. Mouse over the question mark for details."
        help="Enter and publish placements for this event. Upload a winner photo (portrait) and a photo of the winning work (painting, product, or still). If the public event page already shows Official results from a podium block, import those names here so they become editable table rows."
      />
      <CompetitionAdminNav eventId={eventId} />
      <AdminViewSectionCard
        title="Results & Placements"
        subtitle="Manage winner rows, podium drafts, and publication status"
        tone={ADMIN_VIEW_TONES.amber}
        className="mt-6"
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
          </svg>
        }
      >
        <CompetitionResultsEntryGrid
          eventId={eventId}
          competitions={competitions}
          registrations={registrations}
          initialResults={results}
          settings={settings}
          podiumDrafts={podiumDrafts}
          fetchError={fetchError}
        />
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
