'use client';

import { useEffect, useState } from 'react';
import AdminNavigation from '@/components/AdminNavigation';
import {
  deleteGalleryYoutubeVideo,
  fetchGalleryYoutubeVideosAdmin,
  saveGalleryYoutubeVideo,
} from './ApiServerActions';
import { AdminFormActionBar } from '@/components/admin/AdminLabeledIconButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';

const VIDEO_ROW_TONES = [
  ADMIN_VIEW_TONES.indigo,
  ADMIN_VIEW_TONES.teal,
  ADMIN_VIEW_TONES.violet,
  ADMIN_VIEW_TONES.sky,
  ADMIN_VIEW_TONES.amber,
  ADMIN_VIEW_TONES.emerald,
] as const;

type VideoRow = {
  key: string;
  id: number | null;
  youtubeUrl: string;
  title: string;
  description: string;
  isActive: boolean;
};

function emptyRow(): VideoRow {
  return {
    key: `new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    id: null,
    youtubeUrl: '',
    title: '',
    description: '',
    isActive: true,
  };
}

function looksLikeYoutubeUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./, '');
    return host === 'youtu.be' || host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com');
  } catch {
    return false;
  }
}

export default function GalleryYoutubeVideosClient() {
  const [rows, setRows] = useState<VideoRow[]>([emptyRow()]);
  const [removedIds, setRemovedIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchGalleryYoutubeVideosAdmin()
      .then((result) => {
        if (cancelled) return;
        if (result.error) {
          setError(result.error);
          return;
        }
        const loaded = result.records.map((record) => ({
          key: `id-${record.id}`,
          id: record.id ?? null,
          youtubeUrl: record.youtubeUrl ?? '',
          title: record.title ?? '',
          description: record.description ?? '',
          isActive: record.isActive !== false,
        }));
        setRows(loaded.length > 0 ? loaded : [emptyRow()]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function updateRow(key: string, patch: Partial<VideoRow>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function addRow() {
    setRows((current) => [...current, emptyRow()]);
  }

  function removeRow(row: VideoRow) {
    if (row.id != null) {
      setRemovedIds((current) => [...current, row.id as number]);
    }
    setRows((current) => {
      const next = current.filter((item) => item.key !== row.key);
      return next.length > 0 ? next : [emptyRow()];
    });
  }

  function validate(): boolean {
    const nextErrors: Record<string, string> = {};
    rows.forEach((row, index) => {
      const url = row.youtubeUrl.trim();
      const hasDetails = row.title.trim() || row.description.trim();
      if (!url && !hasDetails && row.id == null) return;
      if (!url) {
        nextErrors[row.key] = `Video ${index + 1} needs a YouTube URL.`;
        return;
      }
      if (!looksLikeYoutubeUrl(url)) {
        nextErrors[row.key] = `Video ${index + 1} must be a YouTube URL.`;
      }
    });
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSavedMessage(null);
    if (!validate()) return;
    setSaving(true);
    setError(null);

    for (const id of removedIds) {
      const deleted = await deleteGalleryYoutubeVideo(id);
      if (deleted.error) {
        setSaving(false);
        setError(deleted.error);
        return;
      }
    }

    const kept: VideoRow[] = [];
    let order = 0;
    for (const row of rows) {
      const url = row.youtubeUrl.trim();
      if (!url) continue;
      const saved = await saveGalleryYoutubeVideo({
        id: row.id,
        youtubeUrl: url,
        title: row.title.trim(),
        description: row.description.trim(),
        displayOrder: order,
        isActive: row.isActive,
      });
      if (saved.error || !saved.record) {
        setSaving(false);
        setError(saved.error || 'Could not save a gallery video.');
        return;
      }
      kept.push({
        key: `id-${saved.record.id}`,
        id: saved.record.id ?? null,
        youtubeUrl: saved.record.youtubeUrl ?? url,
        title: saved.record.title ?? '',
        description: saved.record.description ?? '',
        isActive: saved.record.isActive !== false,
      });
      order += 1;
    }

    setRemovedIds([]);
    setRows(kept.length > 0 ? kept : [emptyRow()]);
    setSaving(false);
    setSavedMessage('Gallery videos saved. Active videos appear in the MOSC gallery Videos section.');
  }

  const inputClass = (key: string) =>
    `mt-1 block w-full border rounded-xl px-4 py-3 text-base focus:ring-blue-500 ${
      fieldErrors[key] ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-gray-400 focus:border-blue-500'
    }`;

  return (
    <div className="space-y-6">
      <AdminNavigation contextLine="Gallery YouTube video thumbnails for this tenant." />

      <AdminBreadcrumb
        accent="indigo-violet"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Gallery YouTube Videos', tone: 'violet' },
        ]}
      />

      <AdminPageHero
        tone="violet-fuchsia"
        className="mb-0"
        badges={[
          { label: 'Gallery Videos', tone: 'violet', uppercase: true },
          { label: `${rows.filter((r) => r.youtubeUrl.trim()).length} Configured`, tone: 'fuchsia' },
        ]}
        title="Gallery YouTube Videos"
        description="Each URL is shown as a thumbnail in the MOSC redesign gallery Videos section. Leave a row inactive to hide that video without deleting it."
        actions={
          <button
            type="button"
            onClick={addRow}
            className="flex-shrink-0 h-14 min-h-[44px] rounded-xl bg-indigo-100 hover:bg-indigo-200 px-5 flex items-center justify-center gap-3 font-semibold text-indigo-700 transition-all duration-300 hover:scale-105"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-indigo-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </div>
            <span>Add Another URL</span>
          </button>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-5">
        {loading ? <p className="text-sm text-gray-600">Loading gallery videos...</p> : null}
        {error ? <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-800">{error}</div> : null}
        {savedMessage ? (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-sm text-green-800">{savedMessage}</div>
        ) : null}

        {rows.map((row, index) => (
          <AdminViewSectionCard
            key={row.key}
            title={`Video ${index + 1}`}
            subtitle={row.title.trim() || (row.isActive ? 'Visible in gallery' : 'Hidden from gallery')}
            tone={VIDEO_ROW_TONES[index % VIDEO_ROW_TONES.length]}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          >
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => removeRow(row)}
                  className="min-h-[44px] w-full sm:w-auto px-4 rounded-xl bg-red-100 hover:bg-red-200 text-sm font-semibold text-red-700 transition-all"
                >
                  Remove
                </button>
              </div>
            <div>
              <label htmlFor={`url-${row.key}`} className="block text-sm font-medium text-gray-700">
                YouTube URL
              </label>
              <input
                id={`url-${row.key}`}
                type="url"
                value={row.youtubeUrl}
                onChange={(event) => updateRow(row.key, { youtubeUrl: event.target.value })}
                placeholder="https://www.youtube.com/watch?v=..."
                className={inputClass(row.key)}
              />
              {fieldErrors[row.key] ? <div className="text-red-500 text-sm mt-1">{fieldErrors[row.key]}</div> : null}
            </div>
            <div>
              <label htmlFor={`title-${row.key}`} className="block text-sm font-medium text-gray-700">
                Title
              </label>
              <input
                id={`title-${row.key}`}
                type="text"
                value={row.title}
                maxLength={500}
                onChange={(event) => updateRow(row.key, { title: event.target.value })}
                className="mt-1 block w-full border border-gray-400 rounded-xl px-4 py-3 text-base focus:border-blue-500 focus:ring-blue-500"
              />
            </div>
            <div>
              <label htmlFor={`description-${row.key}`} className="block text-sm font-medium text-gray-700">
                Details
              </label>
              <textarea
                id={`description-${row.key}`}
                value={row.description}
                rows={3}
                onChange={(event) => updateRow(row.key, { description: event.target.value })}
                className="mt-1 block w-full border border-gray-400 rounded-xl px-4 py-3 text-base focus:border-blue-500 focus:ring-blue-500"
              />
            </div>
            <label className="flex items-center gap-3 text-sm font-medium text-gray-700">
              <input
                type="checkbox"
                checked={row.isActive}
                onChange={(event) => updateRow(row.key, { isActive: event.target.checked })}
                className="h-4 w-4 rounded border-gray-400 text-indigo-600 focus:ring-indigo-500"
              />
              Show this video in the gallery
            </label>
            </div>
          </AdminViewSectionCard>
        ))}

        <button
          type="button"
          onClick={addRow}
          className="h-14 min-h-[44px] w-full rounded-xl bg-blue-100 hover:bg-blue-200 px-6 font-semibold text-blue-700 transition-all"
        >
          Add Another URL
        </button>

        <AdminFormActionBar
          primaryType="submit"
          primaryLabel={saving ? 'Saving…' : 'Save gallery videos'}
          primaryIntent="save"
          primaryDisabled={saving || loading}
        />
      </form>
    </div>
  );
}
