'use client';

import { useEffect, useMemo, useState } from 'react';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import AdminNavigation from '@/components/AdminNavigation';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import AdminTableActionButtons from '@/components/admin/AdminTableActionButtons';
import AdminTenantFilterBar from '@/components/admin/AdminTenantFilterBar';
import { useAdminTenantId } from '../AdminTenantContext';
import type { LastMatchDTO } from '@/types/lastMatch';
import { deleteMatchCard, listMatchCards, saveMatchCard } from './ApiServerActions';

const DEFAULT_TIME_ZONE = 'America/New_York';

/** Zones most clubs use, shown first; the full IANA list follows. */
const COMMON_TIME_ZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Phoenix',
  'America/Los_Angeles',
  'America/Anchorage',
  'Pacific/Honolulu',
  'America/Toronto',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Kolkata',
  'Asia/Dubai',
  'Australia/Sydney',
];

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const inputClass =
  'mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base';

type FormState = {
  id?: number | null;
  tenantId?: string;
  homeName: string;
  awayName: string;
  homeLogoUrl: string;
  awayLogoUrl: string;
  matchDate: string; // YYYY-MM-DD
  kickoffTime: string; // HH:mm or ''
  timeZone: string;
  leagueName: string;
  matchKind: 'PAST' | 'UPCOMING';
  homeScore: string;
  awayScore: string;
  priorityOrder: string;
  isActive: boolean;
  createdAt?: string;
};

const emptyForm = (): FormState => ({
  homeName: '',
  awayName: '',
  homeLogoUrl: '',
  awayLogoUrl: '',
  matchDate: '',
  kickoffTime: '',
  timeZone: DEFAULT_TIME_ZONE,
  leagueName: '',
  matchKind: 'UPCOMING',
  homeScore: '0',
  awayScore: '0',
  priorityOrder: '',
  isActive: true,
});

/** "December 19, 2026" -> "2026-12-19" (empty when it can't be read). */
function labelToIso(label?: string | null): string {
  const parsed = new Date((label || '').trim());
  if (!label || Number.isNaN(parsed.getTime())) return '';
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
}

/** "2026-12-19" -> "December 19, 2026" (the format the public sites read). */
function isoToLabel(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`;
}

function splitTitle(title?: string | null): [string, string] {
  const parts = (title || '').split(/\s+vs\.?\s+/i);
  return [parts[0]?.trim() || '', parts.slice(1).join(' vs ').trim()];
}

function zoneAbbreviation(timeZone: string, isoDate: string): string {
  if (!timeZone) return '';
  const at = /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? new Date(`${isoDate}T12:00:00Z`) : new Date();
  try {
    return (
      new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' })
        .formatToParts(at)
        .find((p) => p.type === 'timeZoneName')?.value || ''
    );
  } catch {
    return '';
  }
}

/** "19:30" or "19:30:00" -> "7:30 PM EST" for the given zone and date. */
function kickoffPreview(time: string | null | undefined, timeZone: string | null | undefined, isoDate: string): string {
  const m = /^(\d{1,2}):(\d{2})/.exec(time || '');
  if (!m) return '';
  const hours = Number(m[1]);
  const clock = `${hours % 12 === 0 ? 12 : hours % 12}:${m[2]} ${hours < 12 ? 'AM' : 'PM'}`;
  const zone = zoneAbbreviation(timeZone || DEFAULT_TIME_ZONE, isoDate);
  return zone ? `${clock} ${zone}` : clock;
}

function toForm(card: LastMatchDTO): FormState {
  const [homeName, awayName] = splitTitle(card.title);
  return {
    id: card.id,
    tenantId: card.tenantId,
    homeName,
    awayName,
    homeLogoUrl: card.homeLogoUrl || '',
    awayLogoUrl: card.awayLogoUrl || '',
    matchDate: labelToIso(card.matchDateLabel),
    kickoffTime: (card.kickoffTime || '').slice(0, 5),
    timeZone: card.timeZone || DEFAULT_TIME_ZONE,
    leagueName: card.leagueName || '',
    matchKind: (card.matchKind || 'PAST').toUpperCase() === 'UPCOMING' ? 'UPCOMING' : 'PAST',
    homeScore: String(card.homeScore ?? 0),
    awayScore: String(card.awayScore ?? 0),
    priorityOrder: card.priorityOrder == null ? '' : String(card.priorityOrder),
    isActive: card.isActive !== false,
    createdAt: card.createdAt,
  };
}

function toDto(form: FormState): LastMatchDTO {
  return {
    id: form.id ?? null,
    tenantId: form.tenantId,
    title: `${form.homeName.trim()} vs ${form.awayName.trim()}`,
    homeLogoUrl: form.homeLogoUrl.trim(),
    awayLogoUrl: form.awayLogoUrl.trim(),
    matchDateLabel: isoToLabel(form.matchDate),
    kickoffTime: form.kickoffTime ? `${form.kickoffTime}:00` : null,
    timeZone: form.timeZone || DEFAULT_TIME_ZONE,
    leagueName: form.leagueName.trim(),
    matchKind: form.matchKind,
    homeScore: Number(form.homeScore) || 0,
    awayScore: Number(form.awayScore) || 0,
    priorityOrder: form.priorityOrder === '' ? null : Number(form.priorityOrder),
    isActive: form.isActive,
    ...(form.createdAt ? { createdAt: form.createdAt, updatedAt: new Date().toISOString() } : {}),
  };
}

function whenLabel(card: LastMatchDTO): string {
  const kickoff = kickoffPreview(card.kickoffTime, card.timeZone, labelToIso(card.matchDateLabel));
  return kickoff ? `${card.matchDateLabel} · ${kickoff}` : card.matchDateLabel;
}

function KindBadge({ kind }: { kind?: string }) {
  const upcoming = (kind || '').toUpperCase() === 'UPCOMING';
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        upcoming ? 'bg-blue-100 text-blue-800' : 'bg-emerald-100 text-emerald-800'
      }`}
    >
      {upcoming ? 'Fixture' : 'Result'}
    </span>
  );
}

function Logo({ src, alt }: { src?: string; alt: string }) {
  if (!src) return <span className="inline-block h-8 w-8 rounded-full bg-gray-100" aria-hidden />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className="h-8 w-8 rounded-full object-contain bg-white border border-gray-200" />;
}

export default function MatchCardsAdminClient({ initialCards = [] }: { initialCards?: LastMatchDTO[] }) {
  const tenantId = useAdminTenantId();
  const [cards, setCards] = useState<LastMatchDTO[]>(initialCards);
  const [loading, setLoading] = useState(initialCards.length === 0);
  const [mode, setMode] = useState<'list' | 'edit'>('list');
  const [form, setForm] = useState<FormState>(emptyForm());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<'ALL' | 'UPCOMING' | 'PAST'>('ALL');

  const zoneOptions = useMemo(() => {
    let all: string[] = [];
    try {
      all = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('timeZone') || [];
    } catch {
      all = [];
    }
    const rest = all.filter((z) => !COMMON_TIME_ZONES.includes(z));
    return { common: COMMON_TIME_ZONES, rest };
  }, []);

  async function refresh() {
    const rows = await listMatchCards(tenantId);
    setCards(Array.isArray(rows) ? rows : []);
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listMatchCards(tenantId)
      .then((rows) => {
        if (!cancelled) setCards(Array.isArray(rows) ? rows : []);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  const visible = cards.filter((c) => filter === 'ALL' || (c.matchKind || '').toUpperCase() === filter);

  function startCreate() {
    setForm(emptyForm());
    setError('');
    setMode('edit');
  }

  function startEdit(card: LastMatchDTO) {
    setForm(toForm(card));
    setError('');
    setMode('edit');
  }

  function backToList() {
    setMode('list');
    setForm(emptyForm());
    setError('');
  }

  async function onSave(event: React.FormEvent) {
    event.preventDefault();
    if (!form.homeName.trim() || !form.awayName.trim()) return setError('Enter both team names.');
    if (!form.matchDate) return setError('Pick the match date.');
    if (!form.homeLogoUrl.trim() || !form.awayLogoUrl.trim()) return setError('Enter both team logo URLs.');
    setBusy(true);
    setError('');
    try {
      await saveMatchCard(toDto(form), form.tenantId || tenantId);
      await refresh();
      backToList();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(card: LastMatchDTO) {
    if (!card.id) return;
    if (!window.confirm(`Delete "${card.title}" (${card.matchDateLabel})? This cannot be undone. To hide it instead, untick Active.`)) return;
    setBusy(true);
    setError('');
    try {
      await deleteMatchCard(card.id, card.tenantId || tenantId);
      if (form.id === card.id) backToList();
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const preview = kickoffPreview(form.kickoffTime, form.timeZone, form.matchDate);

  if (mode === 'edit') {
    return (
      <>
        <AdminNavigation />
        <div className="space-y-6 mt-2">
          <AdminBreadcrumb
            accent="blue-cyan"
            className="mb-2"
            items={[
              { label: 'Admin Dashboard', href: '/admin' },
              { label: 'Matches & fixtures', href: '/admin/match-cards', tone: 'blue' },
              { label: form.id ? 'Edit match' : 'Add match', tone: 'cyan' },
            ]}
          />

          <AdminPageHero
            tone="blue-indigo"
            className="mb-0"
            title={form.id ? 'Edit match' : 'Add match'}
            description="Fixtures and results shown on the club site's homepage and Matches page."
            badges={[
              { label: 'Sports', tone: 'blue', uppercase: true },
              { label: form.matchKind === 'UPCOMING' ? 'Fixture' : 'Result', tone: form.matchKind === 'UPCOMING' ? 'sky' : 'emerald' },
            ]}
            actions={<AdminBackButton onClick={backToList} label="Back to matches" />}
          />

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700 whitespace-pre-wrap">{error}</div>
          )}

          <form onSubmit={onSave} className="space-y-6">
            <AdminViewSectionCard
              title="Teams"
              subtitle="Enter home and away team names and logo image URLs."
              tone={ADMIN_VIEW_TONES.blue}
              icon={
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              }
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Home team</label>
                  <input className={inputClass} value={form.homeName} onChange={(e) => setForm({ ...form, homeName: e.target.value })} required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Away team</label>
                  <input className={inputClass} value={form.awayName} onChange={(e) => setForm({ ...form, awayName: e.target.value })} required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Home logo URL</label>
                  <div className="flex items-center gap-3">
                    <input className={inputClass} value={form.homeLogoUrl} onChange={(e) => setForm({ ...form, homeLogoUrl: e.target.value })} placeholder="/images/... or https://..." required />
                    <Logo src={form.homeLogoUrl} alt="Home logo preview" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Away logo URL</label>
                  <div className="flex items-center gap-3">
                    <input className={inputClass} value={form.awayLogoUrl} onChange={(e) => setForm({ ...form, awayLogoUrl: e.target.value })} placeholder="/images/... or https://..." required />
                    <Logo src={form.awayLogoUrl} alt="Away logo preview" />
                  </div>
                </div>
              </div>
            </AdminViewSectionCard>

            <AdminViewSectionCard
              title="Date and kickoff"
              subtitle="Set the match date, optional kickoff time, and time zone."
              tone={ADMIN_VIEW_TONES.teal}
              icon={
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              }
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Match date</label>
                  <input type="date" className={inputClass} value={form.matchDate} onChange={(e) => setForm({ ...form, matchDate: e.target.value })} required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Kickoff time (optional)</label>
                  <input type="time" className={inputClass} value={form.kickoffTime} onChange={(e) => setForm({ ...form, kickoffTime: e.target.value })} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Time zone</label>
                  <select className={inputClass} value={form.timeZone} onChange={(e) => setForm({ ...form, timeZone: e.target.value })}>
                    <optgroup label="Common">
                      {zoneOptions.common.map((z) => (
                        <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>
                      ))}
                    </optgroup>
                    {zoneOptions.rest.length > 0 && (
                      <optgroup label="All time zones">
                        {zoneOptions.rest.map((z) => (
                          <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>
              </div>
              <p className="text-sm text-gray-600">
                {preview
                  ? <>The site will show <span className="font-semibold text-gray-900">{isoToLabel(form.matchDate) || 'the date'} · {preview}</span>. Daylight saving (EST/EDT) follows the match date.</>
                  : 'Leave the time empty when only the date is known; the site then shows the date only.'}
              </p>
            </AdminViewSectionCard>

            <AdminViewSectionCard
              title="Match details"
              subtitle="League label, match type, scores, display order, and active toggle."
              tone={ADMIN_VIEW_TONES.violet}
              icon={
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              }
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700">League or competition</label>
                  <input className={inputClass} value={form.leagueName} onChange={(e) => setForm({ ...form, leagueName: e.target.value })} required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Type</label>
                  <select className={inputClass} value={form.matchKind} onChange={(e) => setForm({ ...form, matchKind: e.target.value as FormState['matchKind'] })}>
                    <option value="UPCOMING">Fixture (upcoming)</option>
                    <option value="PAST">Result (played)</option>
                  </select>
                </div>
                {form.matchKind === 'PAST' && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Home score</label>
                      <input type="number" min={0} className={inputClass} value={form.homeScore} onChange={(e) => setForm({ ...form, homeScore: e.target.value })} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Away score</label>
                      <input type="number" min={0} className={inputClass} value={form.awayScore} onChange={(e) => setForm({ ...form, awayScore: e.target.value })} />
                    </div>
                  </>
                )}
                <div>
                  <label className="block text-sm font-medium text-gray-700">Display order (optional)</label>
                  <input type="number" className={inputClass} value={form.priorityOrder} onChange={(e) => setForm({ ...form, priorityOrder: e.target.value })} />
                </div>
              </div>
              <label className="inline-flex items-center gap-3 cursor-pointer select-none">
                <input type="checkbox" className="h-6 w-6 rounded border-gray-400" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
                <span className="text-sm font-semibold text-gray-700">Active (shown on the site)</span>
              </label>
            </AdminViewSectionCard>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                disabled={busy}
                type="submit"
                className="flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 disabled:opacity-50"
                title="Save match"
                aria-label="Save match"
              >
                <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <span className="font-semibold text-green-700">{busy ? 'Saving…' : 'Save match'}</span>
              </button>
              <button
                type="button"
                onClick={backToList}
                className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 px-6 transition-all duration-300 hover:scale-105"
                title="Cancel"
                aria-label="Cancel"
              >
                <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </div>
                <span className="font-semibold text-blue-700">Cancel</span>
              </button>
            </div>
          </form>
        </div>
      </>
    );
  }

  return (
    <>
      <AdminNavigation />
      <div className="space-y-6 mt-2">
        <AdminBreadcrumb
          accent="blue-cyan"
          className="mb-2"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            {
              label: 'Matches & fixtures',
              tone: 'cyan',
              icon: (
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              ),
            },
          ]}
        />

        <AdminPageHero
          tone="blue-indigo"
          className="mb-0"
          title="Matches & fixtures"
          description="Upcoming fixtures and results shown on a sports club site, with kickoff time and time zone."
          badges={[
            { label: 'Sports', tone: 'blue', uppercase: true },
            { label: `${cards.length} total`, tone: 'cyan' },
          ]}
          actions={
            <>
              <AdminBackButton href="/admin" label="Back to Admin" />
              <button
                type="button"
                onClick={startCreate}
                className="flex-shrink-0 h-14 min-h-[44px] w-full sm:w-auto rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
                title="Add match"
                aria-label="Add match"
              >
                <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <span className="font-semibold text-blue-700">Add match</span>
              </button>
            </>
          }
        />

        <AdminViewSectionCard
          title="Filter matches"
          subtitle="Scope by tenant and toggle between all matches, upcoming fixtures, or past results."
          tone={ADMIN_VIEW_TONES.sky}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
          }
        >
          <AdminTenantFilterBar />

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter matches">
            {(['ALL', 'UPCOMING', 'PAST'] as const).map((key) => {
              const active = filter === key;
              const inactiveClass =
                key === 'ALL'
                  ? 'bg-indigo-100 text-indigo-800 hover:bg-indigo-200'
                  : key === 'UPCOMING'
                  ? 'bg-sky-100 text-sky-800 hover:bg-sky-200'
                  : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200';
              const activeClass =
                key === 'ALL'
                  ? 'bg-indigo-600 text-white'
                  : key === 'UPCOMING'
                  ? 'bg-sky-600 text-white'
                  : 'bg-emerald-600 text-white';
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(key)}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${active ? activeClass : inactiveClass}`}
                >
                  {key === 'ALL' ? 'All' : key === 'UPCOMING' ? 'Fixtures' : 'Results'}
                </button>
              );
            })}
          </div>
        </AdminViewSectionCard>

        {error && <p className="text-red-600 text-sm whitespace-pre-wrap">{error}</p>}

        <AdminViewSectionCard
          title="Fixtures & results"
          subtitle={`Showing ${visible.length} match${visible.length === 1 ? '' : 'es'}.`}
          tone={ADMIN_VIEW_TONES.indigo}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
            </svg>
          }
        >

        {!loading && visible.length > 0 ? (
          <AdminMobileCardList>
            {visible.map((card) => (
              <article key={card.id} className="rounded-xl border-2 border-blue-200 bg-white shadow-sm p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Logo src={card.homeLogoUrl} alt="" />
                  <Logo src={card.awayLogoUrl} alt="" />
                  <KindBadge kind={card.matchKind} />
                  {card.isActive === false && <span className="text-xs font-semibold text-gray-500">Hidden</span>}
                </div>
                <h3 className="text-base font-bold text-gray-900 break-words">{card.title}</h3>
                <p className="text-sm text-gray-600">{whenLabel(card)}</p>
                <p className="text-sm text-gray-500 mb-3">{card.leagueName}</p>
                <AdminTableActionButtons size="compact" onEdit={() => startEdit(card)} onDelete={() => onDelete(card)} editLabel="Edit match" deleteLabel="Delete match" />
              </article>
            ))}
          </AdminMobileCardList>
        ) : (
          <div className="md:hidden rounded-xl border-2 border-blue-200 bg-blue-50 p-6 text-center text-sm text-blue-800">
            {loading ? 'Loading matches…' : 'No matches yet. Add a fixture to get started.'}
          </div>
        )}

        <div className="hidden md:block bg-white border border-gray-200 rounded-xl shadow-sm overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-blue-50 border-b border-blue-100">
              <tr className="text-left text-blue-900">
                <th className="px-4 py-3 font-semibold">Match</th>
                <th className="px-4 py-3 font-semibold">Date and kickoff</th>
                <th className="px-4 py-3 font-semibold">League</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Score</th>
                <th className="px-4 py-3 font-semibold">Active</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">Loading matches…</td>
                </tr>
              )}
              {!loading && visible.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">No matches yet. Add a fixture to get started.</td>
                </tr>
              )}
              {!loading &&
                visible.map((card) => (
                  <tr key={card.id} className="border-t border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Logo src={card.homeLogoUrl} alt="" />
                        <Logo src={card.awayLogoUrl} alt="" />
                        <span className="font-medium text-gray-900">{card.title}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{whenLabel(card)}</td>
                    <td className="px-4 py-3 text-gray-700">{card.leagueName}</td>
                    <td className="px-4 py-3"><KindBadge kind={card.matchKind} /></td>
                    <td className="px-4 py-3 text-gray-700">{(card.matchKind || '').toUpperCase() === 'PAST' ? `${card.homeScore}–${card.awayScore}` : '—'}</td>
                    <td className="px-4 py-3 text-gray-700">{card.isActive === false ? 'No' : 'Yes'}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        <AdminTableActionButtons size="compact" onEdit={() => startEdit(card)} onDelete={() => onDelete(card)} editLabel="Edit match" deleteLabel="Delete match" />
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        </AdminViewSectionCard>
      </div>
    </>
  );
}
