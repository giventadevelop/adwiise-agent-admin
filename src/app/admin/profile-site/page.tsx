'use client';

import React, { useEffect, useState, useTransition } from 'react';
import AdminNavigation from '@/components/AdminNavigation';
import { useAdminTenantId } from '../AdminTenantContext';
import TenantSiteTypePicker from '../TenantSiteTypePicker';
import type { PublicProfileDTO } from '@/types/profileSite';
import {
  fetchPublicProfileServer,
  upsertPublicProfileServer,
  fetchProfileCollectionServer,
  createProfileItemServer,
  updateProfileItemServer,
  deleteProfileItemServer,
  fetchProfileLookupsServer,
  applyProfilePackPresetsServer,
  type ProfileCollectionPath,
  type ProfileLookups,
} from './ApiServerActions';
import ProfileAudiencePanel from './ProfileAudiencePanel';
import ProfileBookingPanel from './ProfileBookingPanel';
import ProfileAppointmentsPanel from './ProfileAppointmentsPanel';
import AdminLabeledIconButton, { AdminFormActionBar } from '@/components/admin/AdminLabeledIconButton';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';

/* ------------------------------------------------------------------------ */
/* Config-driven collection sections                                         */
/* ------------------------------------------------------------------------ */

interface FieldConfig {
  name: string;
  label: string;
  /** lookup: a dropdown of catalog rows by id (see ProfileLookups); the value is sent as a number */
  type: 'text' | 'date' | 'number' | 'checkbox' | 'select' | 'textarea' | 'lookup';
  options?: string[];
  lookup?: keyof ProfileLookups;
  required?: boolean;
}

interface CollectionConfig {
  key: string;
  title: string;
  path: ProfileCollectionPath;
  columns: { name: string; label: string }[];
  fields: FieldConfig[];
  /** Rows belong to the public profile (publicProfileId is sent on create) */
  needsProfileId?: boolean;
}

const EMPTY_LOOKUPS: ProfileLookups = { packs: [], achievementCategories: [], sportsCategories: [], galleryAlbums: [] };

const COLLECTIONS: CollectionConfig[] = [
  {
    key: 'writings',
    title: 'Writings / Portfolio',
    path: '/api/profile-writings',
    columns: [
      { name: 'title', label: 'Title' },
      { name: 'writingType', label: 'Type' },
      { name: 'publicationName', label: 'Publication' },
      { name: 'status', label: 'Status' },
      { name: 'displayOrder', label: 'Order' },
    ],
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true },
      { name: 'writingType', label: 'Type', type: 'select', options: ['ORIGINAL', 'REPUBLISHED', 'EXTERNAL_LINK'] },
      { name: 'slug', label: 'URL slug', type: 'text' },
      { name: 'externalUrl', label: 'External URL', type: 'text' },
      { name: 'publicationName', label: 'Publication', type: 'text' },
      { name: 'featuredImageUrl', label: 'Featured image URL', type: 'text' },
      { name: 'excerpt', label: 'Excerpt', type: 'textarea' },
      { name: 'body', label: 'Body (full article)', type: 'textarea' },
      { name: 'publishedAt', label: 'Published', type: 'date' },
      { name: 'status', label: 'Status', type: 'select', options: ['DRAFT', 'PUBLISHED', 'ARCHIVED'] },
      { name: 'displayOrder', label: 'Display order', type: 'number' },
    ],
  },
  {
    key: 'achievements',
    title: 'Achievements',
    path: '/api/profile-achievements',
    columns: [
      { name: 'title', label: 'Title' },
      { name: 'category', label: 'Category' },
      { name: 'resultLabel', label: 'Result' },
      { name: 'issuer', label: 'Issuer' },
      { name: 'achievementDate', label: 'Date' },
      { name: 'displayOrder', label: 'Order' },
    ],
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true },
      { name: 'category', label: 'Category', type: 'select', options: ['AWARD', 'HONOR', 'SPEAKING', 'EDUCATION', 'OTHER'] },
      { name: 'achievementCategoryId', label: 'Sport / award type', type: 'lookup', lookup: 'achievementCategories' },
      { name: 'competitionName', label: 'Competition / exhibition', type: 'text' },
      { name: 'resultLabel', label: 'Result (Gold, 1st, 10.21 s)', type: 'text' },
      { name: 'location', label: 'Location', type: 'text' },
      { name: 'issuer', label: 'Issuer', type: 'text' },
      { name: 'achievementDate', label: 'Date', type: 'date' },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'url', label: 'URL', type: 'text' },
      { name: 'imageUrl', label: 'Image URL', type: 'text' },
      { name: 'displayOrder', label: 'Display order', type: 'number' },
      { name: 'isFeatured', label: 'Featured', type: 'checkbox' },
    ],
  },
  {
    key: 'stats',
    title: 'Stats (season and career)',
    path: '/api/profile-stats',
    needsProfileId: true,
    columns: [
      { name: 'statLabel', label: 'Stat' },
      { name: 'statValue', label: 'Value' },
      { name: 'seasonLabel', label: 'Season' },
      { name: 'sportsCategoryId', label: 'Sport' },
      { name: 'displayOrder', label: 'Order' },
    ],
    fields: [
      { name: 'statLabel', label: 'Stat (e.g. Goals)', type: 'text', required: true },
      { name: 'statValue', label: 'Value (e.g. 14 or 10.21 s)', type: 'text', required: true },
      { name: 'seasonLabel', label: 'Season (e.g. 2025-26 or Career)', type: 'text' },
      { name: 'sportsCategoryId', label: 'Sport', type: 'lookup', lookup: 'sportsCategories' },
      { name: 'displayOrder', label: 'Display order', type: 'number' },
      { name: 'isFeatured', label: 'Featured', type: 'checkbox' },
    ],
  },
  {
    key: 'affiliations',
    title: 'Affiliations',
    path: '/api/profile-affiliations',
    columns: [
      { name: 'organizationName', label: 'Organization' },
      { name: 'role', label: 'Role' },
      { name: 'startDate', label: 'From' },
      { name: 'endDate', label: 'To' },
      { name: 'displayOrder', label: 'Order' },
    ],
    fields: [
      { name: 'organizationName', label: 'Organization', type: 'text', required: true },
      { name: 'role', label: 'Role', type: 'text' },
      { name: 'startDate', label: 'Start date', type: 'date' },
      { name: 'endDate', label: 'End date', type: 'date' },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'logoUrl', label: 'Logo URL', type: 'text' },
      { name: 'url', label: 'URL', type: 'text' },
      { name: 'displayOrder', label: 'Display order', type: 'number' },
    ],
  },
  {
    key: 'projects',
    title: 'Projects / Case Studies',
    path: '/api/profile-projects',
    columns: [
      { name: 'title', label: 'Title' },
      { name: 'clientName', label: 'Client' },
      { name: 'projectDate', label: 'Date' },
      { name: 'isFeatured', label: 'Featured' },
      { name: 'displayOrder', label: 'Order' },
    ],
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true },
      { name: 'slug', label: 'URL slug', type: 'text' },
      { name: 'role', label: 'Your role', type: 'text' },
      { name: 'summary', label: 'Summary', type: 'textarea' },
      { name: 'coverImageUrl', label: 'Cover image URL', type: 'text' },
      { name: 'projectUrl', label: 'Project URL', type: 'text' },
      { name: 'clientName', label: 'Client', type: 'text' },
      { name: 'projectDate', label: 'Date', type: 'date' },
      { name: 'galleryAlbumId', label: 'Photo album', type: 'lookup', lookup: 'galleryAlbums' },
      {
        name: 'outcomeMetricsJson',
        label: 'Outcome metrics JSON',
        type: 'textarea',
      },
      { name: 'displayOrder', label: 'Display order', type: 'number' },
      { name: 'isFeatured', label: 'Featured', type: 'checkbox' },
    ],
  },
  {
    key: 'services',
    title: 'Professional Services',
    path: '/api/profile-services',
    columns: [
      { name: 'title', label: 'Title' },
      { name: 'category', label: 'Category' },
      { name: 'priceFrom', label: 'From' },
      { name: 'isActive', label: 'Active' },
      { name: 'displayOrder', label: 'Order' },
    ],
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true },
      { name: 'slug', label: 'URL slug', type: 'text' },
      {
        name: 'category',
        label: 'Category',
        type: 'select',
        options: ['TAX', 'FINANCIAL', 'LEGAL', 'CONSULTING', 'COACHING', 'TECHNOLOGY', 'HEALTHCARE', 'EDUCATION', 'CREATIVE', 'SPORTS', 'OTHER'],
      },
      { name: 'summary', label: 'Summary', type: 'textarea' },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'coverImageUrl', label: 'Cover image URL', type: 'text' },
      { name: 'priceFrom', label: 'Starting price', type: 'number' },
      {
        name: 'priceUnit',
        label: 'Price unit',
        type: 'select',
        options: ['HOUR', 'SESSION', 'PROJECT', 'MONTH', 'YEAR', 'CUSTOM'],
      },
      { name: 'currency', label: 'Currency', type: 'text' },
      { name: 'ctaLabel', label: 'CTA label', type: 'text' },
      { name: 'ctaUrl', label: 'CTA URL', type: 'text' },
      { name: 'displayOrder', label: 'Display order', type: 'number' },
      { name: 'isFeatured', label: 'Featured', type: 'checkbox' },
      { name: 'isActive', label: 'Active', type: 'checkbox' },
    ],
  },
  {
    key: 'family',
    title: 'Family',
    path: '/api/profile-family-members',
    columns: [
      { name: 'displayName', label: 'Name' },
      { name: 'relationship', label: 'Relationship' },
      { name: 'roleTitle', label: 'Role' },
      { name: 'displayOrder', label: 'Order' },
    ],
    fields: [
      { name: 'displayName', label: 'Display name', type: 'text', required: true },
      {
        name: 'relationship',
        label: 'Relationship',
        type: 'select',
        options: ['SPOUSE', 'CHILD', 'PARENT', 'SIBLING', 'OTHER'],
      },
      { name: 'roleTitle', label: 'Role / title', type: 'text' },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'photoUrl', label: 'Photo URL', type: 'text' },
      { name: 'url', label: 'URL', type: 'text' },
      { name: 'displayOrder', label: 'Display order', type: 'number' },
    ],
  },
  {
    key: 'media',
    title: 'Media / Talks / Downloads',
    path: '/api/profile-media-assets',
    columns: [
      { name: 'title', label: 'Title' },
      { name: 'mediaKind', label: 'Kind' },
      { name: 'fileType', label: 'File type' },
      { name: 'isDownloadable', label: 'Downloadable' },
      { name: 'displayOrder', label: 'Order' },
    ],
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true },
      { name: 'fileUrl', label: 'File / media URL', type: 'text', required: true },
      { name: 'coverImageUrl', label: 'Cover image URL', type: 'text' },
      {
        name: 'mediaKind',
        label: 'Media kind',
        type: 'select',
        options: ['DOCUMENT', 'VIDEO', 'PODCAST', 'PRESS', 'OTHER'],
      },
      { name: 'fileType', label: 'File type', type: 'text' },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'displayOrder', label: 'Display order', type: 'number' },
      { name: 'isDownloadable', label: 'Downloadable', type: 'checkbox' },
      { name: 'requiresEmail', label: 'Requires email', type: 'checkbox' },
    ],
  },
];

type ItemRecord = Record<string, unknown> & { id?: number | null };

const inputClass =
  'mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-2 text-sm';

function CollectionSection({
  config,
  tenantId,
  lookups,
  publicProfileId,
}: {
  config: CollectionConfig;
  tenantId: string;
  lookups: ProfileLookups;
  publicProfileId?: number | null;
}) {
  const lookupLabel = (f: FieldConfig | undefined, value: unknown) => {
    if (!f?.lookup || value == null || value === '') return null;
    return lookups[f.lookup].find((o) => o.value === String(value))?.label ?? String(value);
  };
  const [items, setItems] = useState<ItemRecord[]>([]);
  const [form, setForm] = useState<ItemRecord | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    fetchProfileCollectionServer<ItemRecord>(config.path, tenantId).then((list) => {
      if (!cancelled) setItems(list);
    });
    return () => {
      cancelled = true;
    };
  }, [config.path, tenantId]);

  const reload = async () =>
    setItems(await fetchProfileCollectionServer<ItemRecord>(config.path, tenantId));

  const startCreate = () => {
    const initial: ItemRecord = {};
    for (const f of config.fields) {
      if (f.type === 'checkbox') initial[f.name] = f.name === 'isActive';
      else if (f.type === 'lookup') initial[f.name] = '';
      else if (f.type === 'select' && f.options?.length) initial[f.name] = f.options[0];
      else initial[f.name] = '';
    }
    setForm(initial);
    setEditingId(null);
    setError('');
  };

  const startEdit = (item: ItemRecord) => {
    setForm({ ...item });
    setEditingId((item.id as number) ?? null);
    setError('');
  };

  const submit = () => {
    if (!form) return;
    for (const f of config.fields) {
      if (f.required && !String(form[f.name] ?? '').trim()) {
        setError(`${f.label} is required`);
        return;
      }
    }
    if (config.needsProfileId && !publicProfileId) {
      setError('Save the public profile above first');
      return;
    }
    setError('');
    // Strip empty strings so optional date/number fields don't fail backend validation
    const payload: ItemRecord = {};
    for (const f of config.fields) {
      const v = form[f.name];
      if (v === '' || v == null) continue;
      payload[f.name] = f.type === 'number' || f.type === 'lookup' ? Number(v) : v;
    }
    if (config.needsProfileId) payload.publicProfileId = publicProfileId;
    startTransition(async () => {
      const result = editingId
        ? await updateProfileItemServer(config.path, editingId, tenantId, payload)
        : await createProfileItemServer(config.path, tenantId, payload);
      if (!result) {
        setError('Save failed');
        return;
      }
      await reload();
      setForm(null);
    });
  };

  const remove = (item: ItemRecord) => {
    if (item.id == null) return;
    if (!window.confirm(`Delete this ${config.title.toLowerCase()} entry?`)) return;
    const id = item.id as number;
    startTransition(async () => {
      const ok = await deleteProfileItemServer(config.path, id);
      if (ok) await reload();
    });
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{config.title}</h2>
        <AdminLabeledIconButton label="Add" intent="create" size="sm" onClick={startCreate} />
      </div>

      {form && (
        <div className="border border-gray-200 rounded-lg p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {config.fields.map((f) => (
              <div key={f.name} className={f.type === 'textarea' ? 'md:col-span-3' : ''}>
                <label className="block text-xs font-medium text-gray-600">
                  {f.label}
                  {f.required ? ' *' : ''}
                </label>
                {f.type === 'lookup' ? (
                  <select
                    value={String(form[f.name] ?? '')}
                    onChange={(e) => setForm((p) => (p ? { ...p, [f.name]: e.target.value } : p))}
                    className={inputClass}
                  >
                    <option value="">None</option>
                    {(f.lookup ? lookups[f.lookup] : []).map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : f.type === 'select' ? (
                  <select
                    value={String(form[f.name] ?? '')}
                    onChange={(e) => setForm((p) => (p ? { ...p, [f.name]: e.target.value } : p))}
                    className={inputClass}
                  >
                    {(f.options ?? []).map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                ) : f.type === 'checkbox' ? (
                  <input
                    type="checkbox"
                    checked={Boolean(form[f.name])}
                    onChange={(e) => setForm((p) => (p ? { ...p, [f.name]: e.target.checked } : p))}
                    className="mt-2"
                  />
                ) : f.type === 'textarea' ? (
                  <textarea
                    rows={2}
                    value={String(form[f.name] ?? '')}
                    onChange={(e) => setForm((p) => (p ? { ...p, [f.name]: e.target.value } : p))}
                    className={inputClass}
                  />
                ) : (
                  <input
                    type={f.type}
                    value={String(form[f.name] ?? '')}
                    onChange={(e) => setForm((p) => (p ? { ...p, [f.name]: e.target.value } : p))}
                    className={inputClass}
                  />
                )}
              </div>
            ))}
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <AdminFormActionBar
            onCancel={() => setForm(null)}
            onPrimary={submit}
            primaryLabel={isPending ? 'Saving…' : editingId ? 'Update' : 'Create'}
            primaryIntent={editingId ? 'save' : 'create'}
            primaryDisabled={isPending}
            size="sm"
          />
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50 dark:bg-gray-700">
            <tr>
              {config.columns.map((c) => (
                <th
                  key={c.name}
                  className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider"
                >
                  {c.label}
                </th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {items.length === 0 && (
              <tr>
                <td
                  colSpan={config.columns.length + 1}
                  className="px-3 py-4 text-sm text-gray-500 text-center"
                >
                  No entries.
                </td>
              </tr>
            )}
            {items.map((item) => (
              <tr key={String(item.id)}>
                {config.columns.map((c) => (
                  <td key={c.name} className="px-3 py-2 text-sm text-gray-700 dark:text-gray-300">
                    {typeof item[c.name] === 'boolean'
                      ? item[c.name]
                        ? 'Yes'
                        : 'No'
                      : (lookupLabel(config.fields.find((f) => f.name === c.name), item[c.name]) ??
                        String(item[c.name] ?? '—'))}
                  </td>
                ))}
                <td className="px-3 py-2 text-sm text-right whitespace-nowrap">
                  <div className="inline-flex flex-wrap gap-2 justify-end">
                    <AdminLabeledIconButton
                      label="Edit"
                      intent="edit"
                      size="sm"
                      onClick={() => startEdit(item)}
                    />
                    <AdminLabeledIconButton
                      label="Delete"
                      intent="delete"
                      size="sm"
                      onClick={() => remove(item)}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Public profile form                                                       */
/* ------------------------------------------------------------------------ */

const PROFILE_FIELDS: FieldConfig[] = [
  { name: 'displayName', label: 'Display name', type: 'text', required: true },
  { name: 'tagline', label: 'Tagline', type: 'text' },
  { name: 'headline', label: 'Headline', type: 'text' },
  { name: 'publicSlug', label: 'Public slug', type: 'text' },
  { name: 'contactEmail', label: 'Contact email', type: 'text' },
  { name: 'location', label: 'Location', type: 'text' },
  { name: 'profileImageUrl', label: 'Profile image URL', type: 'text' },
  { name: 'coverImageUrl', label: 'Cover image URL', type: 'text' },
  { name: 'linkedinUrl', label: 'LinkedIn', type: 'text' },
  { name: 'twitterUrl', label: 'X / Twitter', type: 'text' },
  { name: 'facebookUrl', label: 'Facebook', type: 'text' },
  { name: 'instagramUrl', label: 'Instagram', type: 'text' },
  { name: 'youtubeUrl', label: 'YouTube', type: 'text' },
  { name: 'websiteUrl', label: 'Website', type: 'text' },
  { name: 'cvDocumentUrl', label: 'CV document URL', type: 'text' },
  { name: 'bioMarkdown', label: 'Bio (markdown)', type: 'textarea' },
  { name: 'contactFormEnabled', label: 'Enable contact form', type: 'checkbox' },
  { name: 'isPublished', label: 'Published', type: 'checkbox' },
];

export default function ProfileSiteAdminPage() {
  const tenantId = useAdminTenantId();
  const [profile, setProfile] = useState<Partial<PublicProfileDTO>>({});
  const [savedPackCode, setSavedPackCode] = useState('');
  const [lookups, setLookups] = useState<ProfileLookups>(EMPTY_LOOKUPS);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState('');
  const [appointmentsReloadKey, setAppointmentsReloadKey] = useState(0);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setMessage('');
    setLoaded(false);
    if (!tenantId) {
      setProfile({});
      return;
    }
    let cancelled = false;
    fetchPublicProfileServer(tenantId).then((p) => {
      if (!cancelled) {
        setProfile(p ?? {});
        setSavedPackCode(p?.profilePackCode ?? '');
        setLoaded(true);
      }
    });
    fetchProfileLookupsServer(tenantId).then((l) => {
      if (!cancelled) setLookups(l);
    });
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  const saveProfile = () => {
    if (!tenantId) return;
    if (!profile.displayName?.trim()) {
      setMessage('Display name is required');
      return;
    }
    const packCode = profile.profilePackCode ?? '';
    // Booking fields are saved by the Appointment booking panel; leave them out so a stale copy never overwrites them.
    const rest = { ...profile };
    delete rest.bookingUrl;
    delete rest.bookingProvider;
    delete rest.bookingDisplayMode;
    startTransition(async () => {
      const result = await upsertPublicProfileServer(tenantId, {
        ...rest,
        // An empty pack clears it on the server
        profilePackCode: packCode,
        displayName: profile.displayName as string,
      });
      if (!result) {
        setMessage('Save failed.');
        return;
      }
      setProfile(result);
      let note = 'Profile saved.';
      if (packCode && packCode !== savedPackCode) {
        const applied = await applyProfilePackPresetsServer(tenantId, packCode);
        if (applied) note = 'Profile saved. Homepage sections and header links were set for this profile type.';
      }
      setSavedPackCode(result.profilePackCode ?? '');
      setMessage(note);
    });
  };

  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <div className="w-full px-2 sm:px-3 md:px-4 lg:px-6 xl:px-8">
        <AdminNavigation />
      </div>
      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 space-y-6">
        <AdminBreadcrumb
          accent="indigo-violet"
          className="mb-0"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            { label: 'Personal Profile Site', tone: 'violet' },
          ]}
        />

        <AdminPageHero
          tone="violet-fuchsia"
          className="mb-0"
          badges={[
            { label: 'Profile Site', tone: 'violet', uppercase: true },
            ...(tenantId ? [{ label: tenantId, tone: 'indigo' as const }] : [{ label: 'Select Tenant', tone: 'amber' as const }]),
            ...(profile.profilePackCode ? [{ label: profile.profilePackCode, tone: 'teal' as const }] : []),
          ]}
          title="Personal Profile Site"
          description="Administer a tenant's public personal-profile site (PERSONAL_PROFILE / HYBRID site types): profile type, hero profile, writings, achievements, stats, affiliations, projects, media/talks, and audience CRM."
          actions={
            tenantId ? (
              <AdminLabeledIconButton
                label={isPending ? 'Saving…' : 'Save Profile'}
                intent="save"
                onClick={saveProfile}
                disabled={isPending || !loaded}
              />
            ) : undefined
          }
        />

        {!tenantId && (
          <AdminViewSectionCard
            title="Select a Profile Tenant"
            subtitle="Choose a PERSONAL_PROFILE or HYBRID tenant to configure"
            tone={ADMIN_VIEW_TONES.amber}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            }
          >
            <TenantSiteTypePicker
              siteTypes={['PERSONAL_PROFILE', 'HYBRID']}
              title="Personal profile tenants"
            />
          </AdminViewSectionCard>
        )}

        {tenantId && (
          <>
            <AdminViewSectionCard
              title={`Public Profile — ${tenantId}`}
              subtitle="Profile pack, identity, bio, and hero fields"
              tone={ADMIN_VIEW_TONES.violet}
              icon={
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              }
              bodyClassName="space-y-4"
            >

              {!loaded && <p className="text-sm text-gray-500">Loading…</p>}

              {loaded && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-3">
                    <label className="block text-xs font-medium text-gray-600">Profile type</label>
                    <select
                      value={profile.profilePackCode ?? ''}
                      onChange={(e) => setProfile((p) => ({ ...p, profilePackCode: e.target.value }))}
                      className={inputClass}
                    >
                      <option value="">General profile</option>
                      {lookups.packs.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                      {profile.profilePackCode &&
                        !lookups.packs.some((o) => o.value === profile.profilePackCode) && (
                          <option value={profile.profilePackCode}>{profile.profilePackCode}</option>
                        )}
                    </select>
                    <p className="mt-1 text-xs text-gray-500">
                      Choosing a new type sets the homepage sections and header links that suit it when you save. You can
                      still change each one in Tenant Settings.
                    </p>
                  </div>
                  {PROFILE_FIELDS.map((f) => (
                    <div key={f.name} className={f.type === 'textarea' ? 'md:col-span-3' : ''}>
                      <label className="block text-xs font-medium text-gray-600">
                        {f.label}
                        {f.required ? ' *' : ''}
                      </label>
                      {f.type === 'checkbox' ? (
                        <input
                          type="checkbox"
                          checked={Boolean((profile as Record<string, unknown>)[f.name])}
                          onChange={(e) =>
                            setProfile((p) => ({ ...p, [f.name]: e.target.checked }))
                          }
                          className="mt-2"
                        />
                      ) : f.type === 'textarea' ? (
                        <textarea
                          rows={4}
                          value={String((profile as Record<string, unknown>)[f.name] ?? '')}
                          onChange={(e) => setProfile((p) => ({ ...p, [f.name]: e.target.value }))}
                          className={inputClass}
                        />
                      ) : (
                        <input
                          type="text"
                          value={String((profile as Record<string, unknown>)[f.name] ?? '')}
                          onChange={(e) => setProfile((p) => ({ ...p, [f.name]: e.target.value }))}
                          className={inputClass}
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {message && <p className="text-sm text-gray-700">{message}</p>}
            </AdminViewSectionCard>

            <ProfileBookingPanel
              tenantId={tenantId}
              profile={profile}
              onProfileSaved={(saved) => setProfile(saved)}
              onBookingsChanged={() => setAppointmentsReloadKey((k) => k + 1)}
            />

            <ProfileAppointmentsPanel tenantId={tenantId} reloadKey={appointmentsReloadKey} />

            {COLLECTIONS.map((c) => (
              <CollectionSection
                key={c.key}
                config={c}
                tenantId={tenantId}
                lookups={lookups}
                publicProfileId={profile.id ?? null}
              />
            ))}

            <ProfileAudiencePanel tenantId={tenantId} setMessage={setMessage} />
          </>
        )}
      </div>
    </AdminPageShell>
  );
}
