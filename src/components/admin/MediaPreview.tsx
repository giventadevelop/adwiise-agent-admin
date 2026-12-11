'use client';

/**
 * Shared media preview for admin pages.
 *
 * - <MediaPreviewButton item={...} /> renders an eye icon. Clicking it opens a large preview.
 * - <MediaPreviewModal item={...} onClose={...} /> can be used directly by pages that already
 *   manage their own "selected media" state (e.g. click-on-thumbnail lightboxes).
 *
 * Supports images, video, audio, PDF, YouTube links, and falls back to an "Open in new tab"
 * card for anything else (Word, Excel, zip, ...). Pass `gallery` to allow arrow-key / button
 * navigation between items on the same page.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export interface MediaPreviewItem {
  /** URL to load in the preview (presigned/absolute URL or same-origin proxy path). */
  url?: string | null;
  title?: string | null;
  description?: string | null;
  /** MIME type when known (e.g. image/png, video/mp4, application/pdf). */
  contentType?: string | null;
  /** Optional file name used for type detection when the URL has no extension. */
  fileName?: string | null;
}

/** Shape shared by EventMediaDTO and similar media DTOs. */
export interface MediaLike {
  fileUrl?: string | null;
  previewFileUrl?: string | null;
  title?: string | null;
  description?: string | null;
  altText?: string | null;
  contentType?: string | null;
  fileDataContentType?: string | null;
}

function usableUrl(u?: string | null): string | null {
  if (!u) return null;
  const t = u.trim();
  return /^https?:\/\//i.test(t) || t.startsWith('/') ? t : null;
}

/** Builds a preview item from an EventMediaDTO-like record. */
export function toMediaPreviewItem(m: MediaLike): MediaPreviewItem {
  return {
    url: usableUrl(m.previewFileUrl) || usableUrl(m.fileUrl),
    title: m.title || m.altText || null,
    description: m.description || null,
    contentType: m.contentType || m.fileDataContentType || null,
  };
}

export type MediaPreviewKind = 'image' | 'video' | 'audio' | 'pdf' | 'youtube' | 'other';

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|avif|bmp|svg|ico|heic|heif)$/i;
const VIDEO_EXT = /\.(mp4|m4v|mov|webm|ogv|avi|mkv)$/i;
const AUDIO_EXT = /\.(mp3|wav|ogg|oga|m4a|aac|flac)$/i;
const PDF_EXT = /\.pdf$/i;

function urlPath(url: string): string {
  return url.split('?')[0].split('#')[0];
}

export function getYoutubeEmbedUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    let id: string | null = null;
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0] || null;
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') id = u.searchParams.get('v');
      else {
        const m = u.pathname.match(/^\/(embed|shorts|live|v)\/([^/?#]+)/);
        if (m) id = m[2];
      }
    }
    return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0` : null;
  } catch {
    return null;
  }
}

export function getMediaPreviewKind(item: MediaPreviewItem): MediaPreviewKind {
  const url = item.url || '';
  if (getYoutubeEmbedUrl(url)) return 'youtube';
  const ct = (item.contentType || '').toLowerCase();
  if (ct.startsWith('image/')) return 'image';
  if (ct.startsWith('video/')) return 'video';
  if (ct.startsWith('audio/')) return 'audio';
  if (ct === 'application/pdf' || ct.endsWith('/pdf')) return 'pdf';
  const names = [item.fileName || '', url ? urlPath(url) : ''];
  for (const n of names) {
    if (!n) continue;
    if (IMAGE_EXT.test(n)) return 'image';
    if (VIDEO_EXT.test(n)) return 'video';
    if (AUDIO_EXT.test(n)) return 'audio';
    if (PDF_EXT.test(n)) return 'pdf';
  }
  // A content type we know is not previewable.
  if (ct) return 'other';
  // No hints at all: most admin media is images, so try that and fall back on error.
  return 'image';
}

const KIND_LABEL: Record<MediaPreviewKind, string> = {
  image: 'Image',
  video: 'Video',
  audio: 'Audio',
  pdf: 'PDF',
  youtube: 'YouTube',
  other: 'File',
};

export function EyeIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
      />
    </svg>
  );
}

function PreviewBody({ item, kind }: { item: MediaPreviewItem; kind: MediaPreviewKind }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [item.url]);
  const url = item.url || '';
  const title = item.title || 'Media preview';

  if (!url || failed || kind === 'other') {
    return (
      <div className="flex flex-col items-center justify-center gap-4 rounded-xl bg-white px-10 py-12 text-center">
        <svg className="h-16 w-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        <p className="text-gray-700">
          {!url
            ? 'No file is attached to this item.'
            : failed
              ? 'This file could not be shown here.'
              : 'This file type cannot be previewed in the browser.'}
        </p>
        {url && (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700"
          >
            Open in new tab
          </a>
        )}
      </div>
    );
  }

  switch (kind) {
    case 'video':
      return (
        <video
          key={url}
          src={url}
          controls
          autoPlay
          className="max-h-[80vh] max-w-[90vw] rounded-lg bg-black"
          onError={() => setFailed(true)}
        />
      );
    case 'audio':
      return (
        <div className="rounded-xl bg-white p-8">
          <audio key={url} src={url} controls autoPlay style={{ width: 'min(32rem, 80vw)' }} onError={() => setFailed(true)} />
        </div>
      );
    case 'pdf':
      return (
        <iframe
          key={url}
          src={url}
          title={title}
          className="flex-shrink-0 rounded-lg bg-white"
          style={{ width: 'min(64rem, 90vw)', height: '80vh' }}
        />
      );
    case 'youtube':
      return (
        <iframe
          key={url}
          src={getYoutubeEmbedUrl(url) || url}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="flex-shrink-0 rounded-lg bg-black"
          style={{ width: 'min(64rem, 90vw)', aspectRatio: '16 / 9', maxHeight: '80vh' }}
        />
      );
    default:
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={url}
          src={url}
          alt={title}
          className="max-h-[80vh] max-w-[90vw] rounded-lg object-contain shadow-2xl"
          onError={() => setFailed(true)}
        />
      );
  }
}

export interface MediaPreviewModalProps {
  item: MediaPreviewItem | null;
  onClose: () => void;
  /** Optional list of items for prev/next navigation. `item` must be one of them. */
  gallery?: MediaPreviewItem[];
  onNavigate?: (item: MediaPreviewItem) => void;
}

export function MediaPreviewModal({ item, onClose, gallery, onNavigate }: MediaPreviewModalProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const list = gallery && gallery.length > 1 ? gallery : null;
  const index =
    list && item
      ? list.findIndex((g) => g === item || (!!g.url && g.url === item.url && (g.title || '') === (item.title || '')))
      : -1;
  const canNav = !!list && index >= 0 && !!onNavigate;

  const go = useCallback(
    (delta: number) => {
      if (!canNav || !list || !onNavigate) return;
      const next = list[(index + delta + list.length) % list.length];
      onNavigate(next);
    },
    [canNav, list, index, onNavigate]
  );

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [item, onClose, go]);

  if (!mounted || !item) return null;
  const kind = getMediaPreviewKind(item);

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex flex-col items-center justify-center bg-black/90 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={item.title ? `Preview: ${item.title}` : 'Media preview'}
      onClick={(e) => {
        // The modal is portaled, but React still bubbles events to the page's tree.
        e.stopPropagation();
        onClose();
      }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="absolute left-0 right-0 top-0 flex items-center justify-between gap-4 p-4 text-white" onClick={(e) => e.stopPropagation()}>
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold" title={item.title || ''}>
            {item.title || 'Media preview'}
          </p>
          <p className="text-xs text-white/70">
            {KIND_LABEL[kind]}
            {canNav ? ` · ${index + 1} of ${list!.length}` : ''}
          </p>
        </div>
        <div className="flex flex-shrink-0 items-center gap-2">
          {item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg bg-white/15 px-3 py-2 text-sm font-medium hover:bg-white/25"
              title="Open in new tab"
            >
              Open in new tab
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
            title="Close (Esc)"
            aria-label="Close preview"
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      {canNav && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              go(-1);
            }}
            className="absolute left-3 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30"
            title="Previous (←)"
            aria-label="Previous item"
          >
            <svg className="h-7 w-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              go(1);
            }}
            className="absolute right-3 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30"
            title="Next (→)"
            aria-label="Next item"
          >
            <svg className="h-7 w-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </>
      )}

      <div className="mt-12 flex max-h-[85vh] max-w-[92vw] items-center justify-center" onClick={(e) => e.stopPropagation()}>
        <PreviewBody item={item} kind={kind} />
      </div>

      {item.description && (
        <p
          className="mt-3 max-w-3xl text-center text-sm text-white/85 line-clamp-3"
          onClick={(e) => e.stopPropagation()}
          title={item.description}
        >
          {item.description}
        </p>
      )}
    </div>,
    document.body
  );
}

export interface MediaPreviewButtonProps {
  item: MediaPreviewItem;
  /** Other items on the same page, enabling prev/next inside the preview. */
  gallery?: MediaPreviewItem[];
  /**
   * overlay: round icon-only chrome on a thumbnail (position with className).
   * inline: labeled indigo bar for table cells / dense rows (icon + Preview text).
   * action: labeled indigo bar matching Edit/Delete card actions (icon + Preview text).
   * custom: no built-in styling; pass className and children (e.g. a labelled button).
   */
  variant?: 'overlay' | 'inline' | 'action' | 'custom';
  className?: string;
  /** Visible label for action/inline (default "Preview"). Also used for title/aria. */
  label?: string;
  /** Called when the preview opens (e.g. to hide a hover tooltip on the same thumbnail). */
  onOpen?: () => void;
  /** Replaces the default eye icon (use with variant="custom"). */
  children?: React.ReactNode;
}

export function MediaPreviewButton({ item, gallery, variant = 'overlay', className = '', label, onOpen, children }: MediaPreviewButtonProps) {
  const [current, setCurrent] = useState<MediaPreviewItem | null>(null);
  if (!item.url) return null;
  const visibleLabel = label || 'Preview';
  const aria = label || (item.title ? `Preview ${item.title}` : 'Preview media');
  const labeled = variant === 'action' || variant === 'inline';
  const base =
    variant === 'custom'
      ? ''
      : variant === 'action'
      ? 'inline-flex flex-shrink-0 h-14 px-4 rounded-xl bg-indigo-100 hover:bg-indigo-200 items-center justify-center gap-2 sm:gap-3 transition-all duration-300 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-indigo-400 cursor-pointer'
      : variant === 'overlay'
      ? 'flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white shadow-lg transition-all duration-200 hover:scale-110 hover:bg-black/80 focus:outline-none focus:ring-2 focus:ring-white'
      : 'inline-flex flex-shrink-0 h-11 px-3 rounded-xl bg-indigo-100 hover:bg-indigo-200 items-center justify-center gap-2 transition-all duration-300 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-indigo-400 cursor-pointer';
  return (
    <>
      <button
        type="button"
        className={`${base} ${className}`}
        title={visibleLabel}
        aria-label={aria}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setCurrent(item);
          onOpen?.();
        }}
        onMouseEnter={(e) => e.stopPropagation()}
      >
        {children ??
          (labeled ? (
            <>
              <div
                className={`flex-shrink-0 rounded-lg bg-indigo-200 flex items-center justify-center ${
                  variant === 'action' ? 'w-10 h-10' : 'w-8 h-8'
                }`}
              >
                <EyeIcon className={`${variant === 'action' ? 'w-6 h-6' : 'w-5 h-5'} text-indigo-600`} />
              </div>
              <span className="text-sm font-semibold tracking-tight text-indigo-700">{visibleLabel}</span>
            </>
          ) : (
            <EyeIcon className="w-5 h-5" />
          ))}
      </button>
      <MediaPreviewModal
        item={current}
        onClose={() => setCurrent(null)}
        gallery={gallery}
        onNavigate={setCurrent}
      />
    </>
  );
}

export default MediaPreviewButton;
