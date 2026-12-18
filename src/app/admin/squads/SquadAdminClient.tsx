'use client';

import { useEffect, useMemo, useState } from 'react';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import AdminPageShell from '@/components/admin/AdminPageShell';
import type { TeamGroupDTO } from '@/types/teamGroup';
import type { TeamGroupMembershipDTO } from '@/types/league';
import type { TeamMemberDTO } from '@/types/teamMember';
import { deleteMembership, listMemberships, listSquadMembers, listSquads, saveMembership, saveSquad } from '../leagues/ApiServerActions';

export default function SquadAdminClient() {
  const [groups, setGroups] = useState<TeamGroupDTO[]>([]);
  const [members, setMembers] = useState<TeamMemberDTO[]>([]);
  const [memberships, setMemberships] = useState<TeamGroupMembershipDTO[]>([]);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [memberId, setMemberId] = useState('');
  const [selectedGroups, setSelectedGroups] = useState<number[]>([]);
  const [error, setError] = useState('');

  async function load() {
    const [groupRows, memberRows, membershipRows] = await Promise.all([listSquads(), listSquadMembers(), listMemberships()]);
    setGroups(groupRows || []);
    setMembers(memberRows || []);
    setMemberships(membershipRows || []);
  }

  useEffect(() => {
    load().catch((err) => setError(String(err)));
  }, []);

  const memberMemberships = useMemo(
    () => memberships.filter((row) => String(row.teamMemberId) === memberId),
    [memberships, memberId]
  );

  useEffect(() => {
    setSelectedGroups(memberMemberships.map((row) => row.teamGroupId));
  }, [memberId, memberships]);

  async function onCreateGroup(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    try {
      await saveSquad({ id: null, name, categoryLabel: category, teamType: 'SPORTS', isActive: true });
      setName('');
      setCategory('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function onSaveMemberships(event: React.FormEvent) {
    event.preventDefault();
    if (!memberId) return;
    setError('');
    try {
      const current = memberships.filter((row) => String(row.teamMemberId) === memberId);
      for (const groupId of selectedGroups) {
        if (!current.some((row) => row.teamGroupId === groupId)) {
          await saveMembership({ teamGroupId: groupId, teamMemberId: Number(memberId), isActive: true });
        }
      }
      for (const row of current) {
        if (row.id && !selectedGroups.includes(row.teamGroupId)) {
          await deleteMembership(row.id);
        }
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <AdminPageShell maxWidth="5xl" className="space-y-6">
      <AdminBreadcrumb
        accent="emerald-teal"
        className="mb-2"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          {
            label: 'Squads',
            tone: 'emerald',
            icon: (
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            ),
          },
        ]}
      />

      <AdminPageHero
        tone="emerald-teal"
        className="mb-0"
        title="Squads"
        description="Create sports squads and assign roster members across one or more groups."
        badges={[
          { label: 'Sports', tone: 'emerald', uppercase: true },
          { label: `${groups.length} squad${groups.length === 1 ? '' : 's'}`, tone: 'teal' },
          { label: `${members.length} member${members.length === 1 ? '' : 's'}`, tone: 'sky' },
        ]}
        actions={<AdminBackButton href="/admin" label="Back to Admin" />}
      />

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700 whitespace-pre-wrap">
          {error}
        </div>
      )}

      <AdminViewSectionCard
        title="Create squad"
        subtitle="Add a new sports squad with an optional age or division category."
        tone={ADMIN_VIEW_TONES.emerald}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        }
      >
        <form onSubmit={onCreateGroup} className="grid md:grid-cols-3 gap-4 items-center">
          <input className="border border-gray-400 rounded-xl px-4 py-3 text-base focus:border-emerald-500 focus:ring-emerald-500" placeholder="Squad name" value={name} onChange={(e) => setName(e.target.value)} required />
          <input className="border border-gray-400 rounded-xl px-4 py-3 text-base focus:border-emerald-500 focus:ring-emerald-500" placeholder="Category (Kids, Over 40)" value={category} onChange={(e) => setCategory(e.target.value)} />
          <button
            className="flex-shrink-0 h-14 rounded-xl bg-emerald-100 hover:bg-emerald-200 flex items-center justify-center gap-3 px-6 transition-all duration-300 hover:scale-105"
            type="submit"
            title="Create squad"
            aria-label="Create squad"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-emerald-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </div>
            <span className="font-semibold text-emerald-700">Create squad</span>
          </button>
        </form>
      </AdminViewSectionCard>

      <AdminViewSectionCard
        title="Existing squads"
        subtitle="All active squads configured for this workspace."
        tone={ADMIN_VIEW_TONES.sky}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
          </svg>
        }
      >
        {groups.length === 0 ? (
          <p className="text-sm text-slate-600">No squads yet. Create your first squad above.</p>
        ) : (
          <ul className="border border-gray-200 rounded-xl divide-y divide-gray-200 overflow-hidden bg-white">
            {groups.map((group) => (
              <li key={group.id} className="px-4 py-3 flex justify-between items-center hover:bg-sky-50/50 transition-colors">
                <span className="font-semibold text-slate-900">{group.name}</span>
                <span className="inline-flex rounded-full bg-sky-100 text-sky-800 px-3 py-1 text-xs font-semibold">
                  {group.categoryLabel || 'No category'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </AdminViewSectionCard>

      <AdminViewSectionCard
        title="Assign a person to squads"
        subtitle="Pick a member and check the squads they belong to."
        tone={ADMIN_VIEW_TONES.violet}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
          </svg>
        }
      >
        <form onSubmit={onSaveMemberships} className="space-y-4">
          <select className="w-full border border-gray-400 rounded-xl px-4 py-3 text-base focus:border-violet-500 focus:ring-violet-500" value={memberId} onChange={(e) => setMemberId(e.target.value)}>
            <option value="">Choose a member</option>
            {members.map((member) => (
              <option key={member.id} value={member.id || ''}>{member.firstName} {member.lastName}</option>
            ))}
          </select>
          <div className="grid sm:grid-cols-2 gap-3">
            {groups.map((group) => (
              <label key={group.id} className="flex items-center gap-3 text-sm font-medium text-slate-800 rounded-xl border border-violet-200 bg-violet-50/40 px-4 py-2.5 cursor-pointer hover:bg-violet-50">
                <input
                  type="checkbox"
                  className="h-5 w-5 rounded border-gray-400 accent-violet-600"
                  checked={group.id != null && selectedGroups.includes(group.id)}
                  onChange={(e) => {
                    if (group.id == null) return;
                    setSelectedGroups((current) => e.target.checked ? [...current, group.id as number] : current.filter((id) => id !== group.id));
                  }}
                />
                <span>{group.name}{group.categoryLabel ? ` · ${group.categoryLabel}` : ''}</span>
              </label>
            ))}
          </div>
          <button
            className="flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 px-6 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:hover:scale-100"
            type="submit"
            disabled={!memberId}
            title="Save memberships"
            aria-label="Save memberships"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <span className="font-semibold text-green-700">Save memberships</span>
          </button>
        </form>
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
