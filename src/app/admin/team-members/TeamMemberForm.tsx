'use client';

import { stageFileIfLarge } from '@/lib/media/directMediaUpload';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { TeamGroupDTO } from '@/types/teamGroup';
import type { TeamMemberDTO, TeamMemberFormData } from '@/types/teamMember';
import type { TeamMemberAchievementDTO } from '@/types/teamMemberAchievement';
import {
  createTeamMember,
  createTeamMemberAchievement,
  deleteTeamMemberAchievement,
  fetchTeamMemberAchievements,
  resolveTeamMemberPortraitUrl,
  updateTeamMember,
  updateTeamMemberAchievement,
} from './ApiServerActions';
import { uploadSquadMemberProfileImage } from './TeamMemberUploadActions';
import DragDropImageUpload from '@/components/DragDropImageUpload';
import { useAdminTenantId } from '../AdminTenantContext';
import { fetchRosterCatalog } from '../roster-catalogs/ApiServerActions';
import { selectedSportIds } from '@/lib/sportsCategories';
import {
  FOOTBALL_CODE,
  emptySportProfile,
  parseRecentMatches,
  parseSportProfiles,
  serializeRecentMatches,
  serializeSportProfiles,
  type RecentMatchesState,
  type SportProfileDocument,
} from '@/lib/sportProfileForm';
import {
  RecentMatchEditor,
  SportDetailsDialog,
  SportProfileCards,
  buildFootballDetailGroup,
  buildSportDetailGroup,
  type DetailGroup,
} from './SportProfileSections';
import { FieldHint, HintMark } from './FieldHint';

function seasonNumberHint(label: string): string {
  if (label.includes('%')) return 'Percent from 0 to 100. Decimals are allowed. Example: 84.5. Leave blank if unknown.';
  if (label.includes('km/h')) return 'Kilometres per hour. Decimals are allowed. Example: 32.4. Leave blank if unknown.';
  return 'Whole number. Example: 12. Leave blank if unknown.';
}
import type { RosterCatalogDTO } from '@/types/rosterCatalog';

interface TeamMemberFormProps {
  member?: TeamMemberDTO | null;
  groups: TeamGroupDTO[];
  defaultGroupId?: number;
  onSuccess: (member: TeamMemberDTO) => void;
  onCancel: () => void;
}

function parseExpertise(raw?: string): string[] {
  if (!raw) return [''];
  if (raw.startsWith('[')) {
    try {
      const p = JSON.parse(raw);
      return Array.isArray(p) && p.length ? p : [''];
    } catch {
      return [raw];
    }
  }
  return raw.trim() ? raw.split(/\s+/).filter(Boolean) : [''];
}

type AchievementDraft = {
  key: string;
  id?: number;
  title: string;
  achievementDate: string;
  category: string;
  description: string;
};

function numOrNull(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function emptyAchievement(): AchievementDraft {
  return {
    key: `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: '',
    achievementDate: '',
    category: '',
    description: '',
  };
}

export default function TeamMemberForm({
  member,
  groups,
  defaultGroupId,
  onSuccess,
  onCancel,
}: TeamMemberFormProps) {
  const tenantId = useAdminTenantId();
  const [imageFile, setImageFile] = useState<File | null>(null);
  const localPortraitRef = useRef(false);
  const [imagePreview, setImagePreview] = useState<string | null>(() => {
    const raw = member?.profileImageUrl?.trim() || '';
    return /^(https?:|data:|blob:)/i.test(raw) ? raw : null;
  });
  const [expertiseItems, setExpertiseItems] = useState<string[]>(() => parseExpertise(member?.expertise));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [achievements, setAchievements] = useState<AchievementDraft[]>([]);
  const [removedAchievementIds, setRemovedAchievementIds] = useState<number[]>([]);
  const [sportOptions, setSportOptions] = useState<RosterCatalogDTO[]>([]);
  const [achievementOptions, setAchievementOptions] = useState<RosterCatalogDTO[]>([]);
  const [selectedSports, setSelectedSports] = useState<number[]>(() => member?.sportCategoryIds ?? []);
  const [profileDoc, setProfileDoc] = useState<SportProfileDocument>(() => parseSportProfiles(member?.sportProfiles));
  const [recentMatchState, setRecentMatchState] = useState<RecentMatchesState>(() =>
    parseRecentMatches(member?.recentMatches)
  );
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailGroups, setDetailGroups] = useState<DetailGroup[]>([]);

  useEffect(() => {
    const raw = member?.profileImageUrl?.trim() || '';
    const portraitTenantId = member?.tenantId || tenantId;
    localPortraitRef.current = false;
    if (!raw) {
      setImagePreview(null);
      return;
    }
    if (/^(https?:|data:|blob:)/i.test(raw)) {
      setImagePreview(raw);
      return;
    }
    let cancelled = false;
    resolveTeamMemberPortraitUrl(raw, portraitTenantId)
      .then((resolved) => {
        if (!cancelled && !localPortraitRef.current) setImagePreview(resolved);
      })
      .catch(() => {
        if (!cancelled && !localPortraitRef.current) setImagePreview(raw);
      });
    return () => {
      cancelled = true;
    };
  }, [member?.id, member?.profileImageUrl, member?.tenantId, tenantId]);

  const { register, handleSubmit, setValue, watch } = useForm<TeamMemberFormData>({
    defaultValues: {
      teamGroupId: member?.teamGroupId ?? defaultGroupId ?? groups[0]?.id ?? 0,
      firstName: member?.firstName || '',
      lastName: member?.lastName || '',
      title: member?.title || '',
      designation: member?.designation || '',
      bio: member?.bio || '',
      email: member?.email || '',
      expertise: parseExpertise(member?.expertise),
      priorityOrder: member?.priorityOrder ?? 0,
      isActive: member?.isActive ?? true,
      jerseyNumber: member?.jerseyNumber ?? undefined,
      position: member?.position || '',
      lineupSubtitle: member?.lineupSubtitle || '',
      instrument: member?.instrument || '',
      vocalRole: member?.vocalRole || '',
      userProfileId: member?.userProfileId ?? undefined,
      nationality: member?.nationality || '',
      dateOfBirth: member?.dateOfBirth ? member.dateOfBirth.slice(0, 10) : '',
      preferredFoot: member?.preferredFoot || '',
      heightCm: member?.heightCm ?? undefined,
      instagramUrl: member?.instagramUrl || '',
      seasonLabel: member?.seasonLabel || '',
      seasonAppearances: member?.seasonAppearances ?? undefined,
      seasonGoals: member?.seasonGoals ?? undefined,
      seasonAssists: member?.seasonAssists ?? undefined,
      seasonMinutes: member?.seasonMinutes ?? undefined,
      seasonWins: member?.seasonWins ?? undefined,
      seasonDraws: member?.seasonDraws ?? undefined,
      seasonLosses: member?.seasonLosses ?? undefined,
      passAccuracyPct: member?.passAccuracyPct ?? undefined,
      shotAccuracyPct: member?.shotAccuracyPct ?? undefined,
      topSpeedKmh: member?.topSpeedKmh ?? undefined,
      careerAppearances: member?.careerAppearances ?? undefined,
      careerGoals: member?.careerGoals ?? undefined,
      careerAssists: member?.careerAssists ?? undefined,
      coachName: member?.coachName || '',
      coachEmail: member?.coachEmail || '',
      coachPhone: member?.coachPhone || '',
    },
  });

  const watchedGroupId = watch('teamGroupId');

  function openEnteredDetails() {
    const chosen = sportOptions.filter((sport) => sport.id != null && selectedSports.includes(sport.id));
    const values = watch();
    const groups: DetailGroup[] = [];
    if (chosen.some((sport) => sport.code === FOOTBALL_CODE)) {
      groups.push(
        buildFootballDetailGroup({
          position: values.position,
          jerseyNumber: values.jerseyNumber,
          nationality: values.nationality,
          preferredFoot: values.preferredFoot,
          heightCm: values.heightCm,
          seasonLabel: values.seasonLabel,
          seasonAppearances: values.seasonAppearances,
          seasonGoals: values.seasonGoals,
          seasonAssists: values.seasonAssists,
          seasonMinutes: values.seasonMinutes,
          seasonWins: values.seasonWins,
          seasonDraws: values.seasonDraws,
          seasonLosses: values.seasonLosses,
          passAccuracyPct: values.passAccuracyPct,
          shotAccuracyPct: values.shotAccuracyPct,
          topSpeedKmh: values.topSpeedKmh,
          careerAppearances: values.careerAppearances,
          careerGoals: values.careerGoals,
          careerAssists: values.careerAssists,
          coachName: values.coachName,
          coachEmail: values.coachEmail,
          coachPhone: values.coachPhone,
          matches: recentMatchState.rows,
        })
      );
    }
    for (const sport of chosen) {
      if (!sport.code || sport.code === FOOTBALL_CODE) continue;
      groups.push(
        buildSportDetailGroup(
          { code: sport.code, label: sport.label || sport.code },
          profileDoc.profiles[sport.code] ?? emptySportProfile(sport.code)
        )
      );
    }
    setDetailGroups(groups);
    setDetailsOpen(true);
  }
  const groupTeamType = groups.find((g) => g.id === Number(watchedGroupId))?.teamType ?? 'SPORTS';
  const isMusic = groupTeamType === 'MUSIC';
  const isSports = groupTeamType === 'SPORTS';

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchRosterCatalog('sports-categories', tenantId),
      fetchRosterCatalog('achievement-categories', tenantId),
    ])
      .then(([sports, categories]) => {
        if (cancelled) return;
        const activeSports = sports.filter((row) => row.isActive !== false && row.id != null);
        setSportOptions(activeSports);
        setAchievementOptions(categories.filter((row) => row.isActive !== false && row.code));
        setSelectedSports(selectedSportIds(member, activeSports));
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Could not load sports catalogs');
      });
    return () => {
      cancelled = true;
    };
  }, [tenantId, member]);

  useEffect(() => {
    if (member?.id == null) return;
    let cancelled = false;
    fetchTeamMemberAchievements(member.id)
      .then((rows) => {
        if (cancelled) return;
        setAchievements(
          rows.map((row) => ({
            key: `id-${row.id}`,
            id: row.id ?? undefined,
            title: row.title || '',
            achievementDate: row.achievementDate ? row.achievementDate.slice(0, 10) : '',
            category: row.category || '',
            description: row.description || '',
          }))
        );
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Could not load achievements');
      });
    return () => {
      cancelled = true;
    };
  }, [member?.id]);

  const onSubmit = async (data: TeamMemberFormData) => {
    setError('');
    if (!data.teamGroupId) {
      setError('Team group is required');
      return;
    }
    if (!data.firstName?.trim() || !data.lastName?.trim()) {
      setError('First and last name are required');
      return;
    }
    if (achievements.some((row) => row.title.trim() && !row.category)) {
      setError('Each achievement needs a category');
      return;
    }
    setSaving(true);
    try {
      const filteredExpertise = expertiseItems.filter((x) => x.trim());
      const payload = {
        teamGroupId: Number(data.teamGroupId),
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        title: data.title?.trim() || `${data.firstName} ${data.lastName}`,
        designation: data.designation?.trim() || undefined,
        bio: data.bio?.trim() || undefined,
        email: data.email?.trim() || undefined,
        expertise: filteredExpertise.length ? JSON.stringify(filteredExpertise) : undefined,
        priorityOrder: Number(data.priorityOrder) || 0,
        isActive: data.isActive ?? true,
        jerseyNumber:
          data.jerseyNumber != null && !Number.isNaN(Number(data.jerseyNumber))
            ? Number(data.jerseyNumber)
            : null,
        position: data.position?.trim() || undefined,
        lineupSubtitle: data.lineupSubtitle?.trim() || undefined,
        instrument: data.instrument?.trim() || undefined,
        vocalRole: data.vocalRole?.trim() || undefined,
        userProfileId: data.userProfileId ? Number(data.userProfileId) : null,
        nationality: data.nationality?.trim() || undefined,
        dateOfBirth: data.dateOfBirth?.trim() || undefined,
        preferredFoot: data.preferredFoot?.trim() || undefined,
        heightCm:
          data.heightCm != null && !Number.isNaN(Number(data.heightCm)) ? Number(data.heightCm) : null,
        instagramUrl: data.instagramUrl?.trim() || undefined,
        profileImageUrl: member?.profileImageUrl,
        ...(sportOptions.length
          ? {
              sportCategoryIds: selectedSports,
              sportProfiles: serializeSportProfiles(
                profileDoc,
                sportOptions
                  .filter((sport) => sport.id != null && sport.code && selectedSports.includes(sport.id))
                  .map((sport) => sport.code as string)
              ),
            }
          : { sportProfiles: member?.sportProfiles }),
        seasonLabel: data.seasonLabel?.trim() || null,
        seasonAppearances: numOrNull(data.seasonAppearances),
        seasonGoals: numOrNull(data.seasonGoals),
        seasonAssists: numOrNull(data.seasonAssists),
        seasonMinutes: numOrNull(data.seasonMinutes),
        seasonWins: numOrNull(data.seasonWins),
        seasonDraws: numOrNull(data.seasonDraws),
        seasonLosses: numOrNull(data.seasonLosses),
        passAccuracyPct: numOrNull(data.passAccuracyPct),
        shotAccuracyPct: numOrNull(data.shotAccuracyPct),
        topSpeedKmh: numOrNull(data.topSpeedKmh),
        careerAppearances: numOrNull(data.careerAppearances),
        careerGoals: numOrNull(data.careerGoals),
        careerAssists: numOrNull(data.careerAssists),
        coachName: data.coachName?.trim() || null,
        coachEmail: data.coachEmail?.trim() || null,
        coachPhone: data.coachPhone?.trim() || null,
        recentMatches: isMusic ? member?.recentMatches ?? null : serializeRecentMatches(recentMatchState),
      };

      let result =
        member?.id != null
          ? await updateTeamMember(member.id, payload, tenantId)
          : await createTeamMember(payload as Omit<TeamMemberDTO, 'id'>, tenantId);

      if (!result?.id) throw new Error('Save failed');

      const filled = achievements.filter((row) => row.title.trim());
      for (const achievementId of removedAchievementIds) {
        await deleteTeamMemberAchievement(achievementId);
      }
      for (let index = 0; index < filled.length; index += 1) {
        const row = filled[index];
        const body: Omit<TeamMemberAchievementDTO, 'id'> = {
          teamMemberId: result.id,
          title: row.title.trim(),
          description: row.description.trim() || undefined,
          achievementDate: row.achievementDate || undefined,
          category: row.category,
          achievementCategoryId:
            achievementOptions.find((option) => option.code === row.category)?.id ?? undefined,
          displayOrder: index,
        };
        if (row.id != null) {
          await updateTeamMemberAchievement(row.id, body, tenantId);
        } else {
          await createTeamMemberAchievement(body, tenantId);
        }
      }

      if (imageFile) {
        const url = await uploadSquadMemberProfileImage(result.id, await stageFileIfLarge(imageFile));
        if (url && !url.startsWith('upload-successful')) {
          result = (await updateTeamMember(result.id, { profileImageUrl: url }, tenantId)) ?? result;
        }
      }

      onSuccess(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const inputClass = 'mt-1 w-full border border-gray-400 rounded-xl px-4 py-3 text-base';

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-w-3xl max-h-[70vh] overflow-y-auto pr-2">
      {error && <p className="text-red-600 text-sm">{error}</p>}

      <FieldHint
        label="Team group *"
        hint="Choose the squad this player belongs to. The name in brackets is the group type, such as football or music."
      >
        <select {...register('teamGroupId', { valueAsNumber: true })} className={inputClass}>
          {groups.map((g) => (
            <option key={g.id} value={g.id ?? ''}>
              {g.name} ({g.teamType})
            </option>
          ))}
        </select>
      </FieldHint>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FieldHint label="First name *" hint="Given name as it should appear on the roster. Example: Arun.">
          <input {...register('firstName')} className={inputClass} />
        </FieldHint>
        <FieldHint label="Last name *" hint="Family name as it should appear on the roster. Example: Nair.">
          <input {...register('lastName')} className={inputClass} />
        </FieldHint>
        <FieldHint label="Title" hint="Optional courtesy title. Example: Mr, Ms, or Dr. Leave blank if unused.">
          <input {...register('title')} className={inputClass} />
        </FieldHint>
        <FieldHint
          label="Priority order"
          hint="Whole number. Lower numbers appear first. Example: 1 is shown before 10."
        >
          <input type="number" {...register('priorityOrder', { valueAsNumber: true })} className={inputClass} />
        </FieldHint>
        {isSports && (
          <>
            <FieldHint label="Jersey number" hint="Shirt number for football. Whole number. Example: 7. Leave blank if unknown.">
              <input type="number" {...register('jerseyNumber', { valueAsNumber: true })} className={inputClass} />
            </FieldHint>
            <FieldHint label="Position" hint="Football role. Example: Striker, Midfielder, or Goalkeeper.">
              <input {...register('position')} className={inputClass} />
            </FieldHint>
          </>
        )}
        {isMusic && (
          <>
            <FieldHint label="Instrument" hint="Instrument this member plays. Example: Violin.">
              <input {...register('instrument')} className={inputClass} />
            </FieldHint>
            <FieldHint label="Vocal role" hint="Singing part, if any. Example: Soprano. Leave blank for instrumentalists.">
              <input {...register('vocalRole')} className={inputClass} />
            </FieldHint>
          </>
        )}
        <div className="md:col-span-2">
          <FieldHint label="Lineup subtitle" hint="Short line under the name. Example: FIRST TEAM. Use capitals if that is the house style.">
            <input {...register('lineupSubtitle')} placeholder="e.g. FIRST TEAM" className={inputClass} />
          </FieldHint>
        </div>
        <div className="md:col-span-2">
          <fieldset className="rounded-xl border border-gray-300 bg-gray-50 p-4">
            <legend className="flex items-center gap-2 px-2 text-sm font-semibold text-gray-900">
              Sports categories
              <HintMark text="Tick every sport this player takes part in. Each ticked sport gets its own section below, except football, which uses Season and career." />
            </legend>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-gray-600">Select every sport this member plays. More than one can be selected.</p>
              <button
                type="button"
                onClick={openEnteredDetails}
                className="h-10 rounded-xl bg-green-100 px-4 text-sm font-semibold text-green-700 hover:bg-green-200"
              >
                View entered details
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {sportOptions.length === 0 && (
                <p className="text-sm text-gray-500">No active sports yet. Add them under Roster catalogs.</p>
              )}
              {sportOptions.map((sport) => {
                const sportId = sport.id as number;
                const checked = selectedSports.includes(sportId);
                return (
                  <label
                    key={sportId}
                    className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 ${
                      checked ? 'border-yellow-400 bg-yellow-50' : 'border-gray-200 bg-white hover:bg-yellow-50'
                    }`}
                  >
                    <span className="relative flex items-center justify-center">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          setSelectedSports((prev) =>
                            prev.includes(sportId) ? prev.filter((id) => id !== sportId) : [...prev, sportId]
                          );
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="custom-checkbox"
                      />
                      <span className="custom-checkbox-tick">
                        {checked && (
                          <svg className="w-6 h-6 text-black" fill="none" stroke="currentColor" strokeWidth="4" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l5 5L19 7" />
                          </svg>
                        )}
                      </span>
                    </span>
                    <span className="text-sm font-medium text-gray-700 select-none">{sport.label}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          <div className="mt-4">
            <SportProfileCards
              sports={sportOptions
                .filter(
                  (sport) =>
                    sport.id != null &&
                    sport.code &&
                    sport.code !== FOOTBALL_CODE &&
                    selectedSports.includes(sport.id)
                )
                .map((sport) => ({ code: sport.code as string, label: sport.label || sport.code || 'Sport' }))}
              profileDocument={profileDoc}
              onChange={setProfileDoc}
            />
          </div>
        </div>
        <FieldHint label="Email" hint="Player email, if they have one. Example: arun@club.com. Leave blank if unknown.">
          <input type="email" {...register('email')} className={inputClass} />
        </FieldHint>
        <FieldHint
          label="User profile ID (optional)"
          hint="Number of an existing login profile, only when this player already has a site account. Leave blank otherwise."
        >
          <input type="number" {...register('userProfileId', { valueAsNumber: true })} className={inputClass} />
        </FieldHint>
        <div className="md:col-span-2">
          <FieldHint label="Role" hint="How the club describes them. Example: Captain, Coach, or Forward.">
            <input {...register('designation')} placeholder="Captain, Coach, Forward" className={inputClass} />
          </FieldHint>
        </div>
        <div className="md:col-span-2">
          <FieldHint label="Biography" hint="A short paragraph in plain sentences. This is the public bio.">
            <textarea {...register('bio')} rows={4} className={inputClass} />
          </FieldHint>
        </div>
        <FieldHint label="Nationality" hint="Country name. Example: India.">
          <input {...register('nationality')} className={inputClass} />
        </FieldHint>
        <FieldHint label="Date of birth" hint="Pick the date from the calendar. Leave blank if it should stay private.">
          <input type="date" {...register('dateOfBirth')} className={inputClass} />
        </FieldHint>
        <FieldHint label="Preferred foot" hint="Choose Left, Right, or Both. Leave as Not set if it does not apply.">
          <select {...register('preferredFoot')} className={inputClass}>
            <option value="">Not set</option>
            <option value="LEFT">Left</option>
            <option value="RIGHT">Right</option>
            <option value="BOTH">Both</option>
          </select>
        </FieldHint>
        <FieldHint label="Height (cm)" hint="Height in centimetres. Whole number. Example: 178.">
          <input type="number" {...register('heightCm', { valueAsNumber: true })} className={inputClass} />
        </FieldHint>
        <div className="md:col-span-2">
          <FieldHint label="Instagram" hint="Full web address, starting with https://. Example: https://instagram.com/mdstrikers.">
            <input {...register('instagramUrl')} placeholder="https://instagram.com/…" className={inputClass} />
          </FieldHint>
        </div>
      </div>

      {isSports && (
        <fieldset className="rounded-xl border border-gray-300 bg-gray-50 p-4">
          <legend className="flex items-center gap-2 px-2 text-sm font-semibold text-gray-900">
            Season and career
            <HintMark text="Football totals for this player. Other sports use the sport cards above. Leave a number blank when you do not have it." />
          </legend>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-3">
              <FieldHint label="Season label" hint="Season name or year. Example: 2026.">
                <input {...register('seasonLabel')} placeholder="2026" className={inputClass} />
              </FieldHint>
            </div>
            {(
              [
                ['seasonAppearances', 'Appearances'],
                ['seasonGoals', 'Goals'],
                ['seasonAssists', 'Assists'],
                ['seasonMinutes', 'Minutes'],
                ['seasonWins', 'Wins'],
                ['seasonDraws', 'Draws'],
                ['seasonLosses', 'Losses'],
                ['passAccuracyPct', 'Pass accuracy %'],
                ['shotAccuracyPct', 'Shot accuracy %'],
                ['topSpeedKmh', 'Top speed (km/h)'],
                ['careerAppearances', 'Career appearances'],
                ['careerGoals', 'Career goals'],
                ['careerAssists', 'Career assists'],
              ] as const
            ).map(([name, label]) => (
              <FieldHint key={name} label={label} hint={seasonNumberHint(label)}>
                <input type="number" step="any" {...register(name, { valueAsNumber: true })} className={inputClass} />
              </FieldHint>
            ))}
            <FieldHint label="Coach name" hint="Coach’s full name. Example: Priya Menon.">
              <input {...register('coachName')} className={inputClass} />
            </FieldHint>
            <FieldHint label="Coach email" hint="Coach email. Example: coach@club.com.">
              <input type="email" {...register('coachEmail')} className={inputClass} />
            </FieldHint>
            <FieldHint label="Coach phone" hint="Phone with area code. Example: +1 202 555 0100.">
              <input {...register('coachPhone')} className={inputClass} />
            </FieldHint>
            <RecentMatchEditor state={recentMatchState} onChange={setRecentMatchState} />
          </div>
        </fieldset>
      )}

      <div>
        <div className="mb-2 flex items-center gap-2">
          <span className="text-sm font-medium text-gray-700">Achievements</span>
          <HintMark text="One card per award. Title is the award name, date is when it was won, and category comes from the roster catalog." />
        </div>
        {achievements.map((row, index) => (
          <div key={row.key} className="mb-3 grid grid-cols-1 md:grid-cols-2 gap-3 rounded-xl border border-gray-200 p-3">
            <div>
              <FieldHint label="Title" hint="Name of the award. Example: League top scorer.">
              <input
                value={row.title}
                onChange={(e) => {
                  const next = [...achievements];
                  next[index] = { ...row, title: e.target.value };
                  setAchievements(next);
                }}
                className={inputClass}
              />
              </FieldHint>
            </div>
            <div>
              <FieldHint label="Date" hint="Date the award was given. Pick it from the calendar.">
              <input
                type="date"
                value={row.achievementDate}
                onChange={(e) => {
                  const next = [...achievements];
                  next[index] = { ...row, achievementDate: e.target.value };
                  setAchievements(next);
                }}
                className={inputClass}
              />
              </FieldHint>
            </div>
            <div>
              <FieldHint label="Category" hint="Choose a category from the list. Add new categories under Roster catalogs if one is missing.">
              <select
                value={row.category}
                onChange={(e) => {
                  const next = [...achievements];
                  next[index] = { ...row, category: e.target.value };
                  setAchievements(next);
                }}
                className={inputClass}
              >
                <option value="">Select a category</option>
                {row.category && !achievementOptions.some((option) => option.code === row.category) && (
                  <option value={row.category}>{row.category}</option>
                )}
                {achievementOptions.map((category) => (
                  <option key={category.id ?? category.code} value={category.code}>
                    {category.label}
                  </option>
                ))}
              </select>
              </FieldHint>
            </div>
            <div className="md:col-span-2">
              <FieldHint label="Description" hint="One or two sentences about the award. Plain language.">
              <textarea
                value={row.description}
                rows={2}
                onChange={(e) => {
                  const next = [...achievements];
                  next[index] = { ...row, description: e.target.value };
                  setAchievements(next);
                }}
                className={inputClass}
              />
              </FieldHint>
            </div>
            <button
              type="button"
              className="text-sm text-red-600 text-left"
              onClick={() => {
                if (row.id != null) setRemovedAchievementIds((prev) => [...prev, row.id as number]);
                setAchievements((prev) => prev.filter((item) => item.key !== row.key));
              }}
            >
              Remove achievement
            </button>
          </div>
        ))}
        <button type="button" className="text-sm text-blue-600" onClick={() => setAchievements((prev) => [...prev, emptyAchievement()])}>
          + Add achievement
        </button>
      </div>

      <div>
        <div className="mb-2 flex items-center gap-2">
          <span className="text-sm font-medium text-gray-700">Skills / expertise</span>
          <HintMark text="One skill per box. Example: Free kicks. Blank boxes are ignored." />
        </div>
        {expertiseItems.map((item, i) => (
          <div key={i} className="flex gap-2 mb-2">
            <input
              value={item}
              onChange={(e) => {
                const next = [...expertiseItems];
                next[i] = e.target.value;
                setExpertiseItems(next);
                setValue('expertise', next);
              }}
              className={inputClass}
            />
          </div>
        ))}
        <button
          type="button"
          className="text-sm text-blue-600"
          onClick={() => setExpertiseItems((prev) => [...prev, ''])}
        >
          + Add skill
        </button>
      </div>

      <div>
        <div className="mb-2 flex items-center gap-2">
          <span className="text-sm font-medium text-gray-700">Portrait image</span>
          <HintMark text="A clear head-and-shoulders photo. JPG or PNG. The face should be fully visible." />
        </div>
        <DragDropImageUpload
          selectedFile={imageFile}
          previewUrl={imagePreview}
          onFileSelect={(file) => {
            localPortraitRef.current = true;
            setImageFile(file);
            const reader = new FileReader();
            reader.onload = () => setImagePreview(reader.result as string);
            reader.readAsDataURL(file);
          }}
          onFileRemove={() => {
            localPortraitRef.current = true;
            setImageFile(null);
            setImagePreview(null);
          }}
        />
      </div>

      <div className="flex items-center gap-3">
      <label className="flex items-center gap-3 cursor-pointer">
        <span className="relative flex items-center justify-center">
          <input
            type="checkbox"
            {...register('isActive')}
            className="custom-checkbox"
            onClick={(e) => e.stopPropagation()}
          />
          <span className="custom-checkbox-tick">
            {watch('isActive') && (
              <svg className="w-6 h-6 text-black" fill="none" stroke="currentColor" strokeWidth="4" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l5 5L19 7" />
              </svg>
            )}
          </span>
        </span>
        <span className="text-sm font-medium text-gray-700 select-none">Active on roster</span>
      </label>
      <HintMark text="Leave this ticked to show the player on the public roster. Untick to hide them without deleting the profile." />
      </div>

      <div className="flex gap-3 pt-2">
        <button
          type="submit"
          disabled={saving}
          className="flex-shrink-0 h-14 rounded-xl bg-rose-100 hover:bg-rose-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 disabled:opacity-50"
        >
          <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-rose-200 flex items-center justify-center">
            <svg className="w-6 h-6 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <span className="font-semibold text-rose-700">
            {saving ? 'Saving…' : member?.id ? 'Update member' : 'Create member'}
          </span>
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
        >
          <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <span className="font-semibold text-blue-700">Cancel</span>
        </button>
      </div>
      {detailsOpen && <SportDetailsDialog groups={detailGroups} onClose={() => setDetailsOpen(false)} />}
    </form>
  );
}
