'use client';

import { useState } from 'react';
import type { IconType } from 'react-icons';
import { FaFacebook, FaInstagram, FaLinkedin, FaTiktok, FaTwitter, FaWhatsapp, FaYoutube } from 'react-icons/fa';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import type { TenantSettingsFormDTO } from '@/app/admin/tenant-management/types';
import { AdminViewFieldLabel } from '@/components/admin/AdminViewSectionCard';

export type SocialUrlKey =
  | 'facebookUrl'
  | 'instagramUrl'
  | 'twitterUrl'
  | 'linkedinUrl'
  | 'youtubeUrl'
  | 'tiktokUrl'
  | 'whatsappUrl';

type SocialLink = {
  key: SocialUrlKey;
  label: string;
  placeholder: string;
  hint: string;
  color: string;
  badgeGradient?: string;
  cardTone: string;
  cardConnectedTone: string;
  inputFocus: string;
  icon: IconType;
  group: 'community' | 'video' | 'messaging';
};

export const SOCIAL_LINKS: SocialLink[] = [
  {
    key: 'facebookUrl',
    label: 'Facebook',
    placeholder: 'https://www.facebook.com/...',
    hint: 'Public page or community group',
    color: '#1877F2',
    cardTone: 'border-blue-200/90 bg-blue-50/55 hover:border-blue-300',
    cardConnectedTone: 'border-blue-400 bg-blue-50/85 shadow-sm',
    inputFocus: 'focus:border-blue-500 focus:ring-blue-200',
    icon: FaFacebook,
    group: 'community',
  },
  {
    key: 'instagramUrl',
    label: 'Instagram',
    placeholder: 'https://www.instagram.com/...',
    hint: 'Official profile & reels',
    color: '#E1306C',
    badgeGradient: 'linear-gradient(135deg, #F58529 0%, #DD2A7B 52%, #8134AF 100%)',
    cardTone: 'border-pink-200/90 bg-pink-50/55 hover:border-pink-300',
    cardConnectedTone: 'border-pink-400 bg-pink-50/85 shadow-sm',
    inputFocus: 'focus:border-pink-500 focus:ring-pink-200',
    icon: FaInstagram,
    group: 'community',
  },
  {
    key: 'twitterUrl',
    label: 'X',
    placeholder: 'https://x.com/...',
    hint: 'News, updates & announcements',
    color: '#1E293B',
    badgeGradient: 'linear-gradient(135deg, #0F172A 0%, #334155 100%)',
    cardTone: 'border-indigo-200/90 bg-indigo-50/50 hover:border-indigo-300',
    cardConnectedTone: 'border-indigo-400 bg-indigo-50/85 shadow-sm',
    inputFocus: 'focus:border-indigo-500 focus:ring-indigo-200',
    icon: FaTwitter,
    group: 'community',
  },
  {
    key: 'linkedinUrl',
    label: 'LinkedIn',
    placeholder: 'https://www.linkedin.com/...',
    hint: 'Organization or company page',
    color: '#0A66C2',
    cardTone: 'border-sky-200/90 bg-sky-50/55 hover:border-sky-300',
    cardConnectedTone: 'border-sky-400 bg-sky-50/85 shadow-sm',
    inputFocus: 'focus:border-sky-500 focus:ring-sky-200',
    icon: FaLinkedin,
    group: 'community',
  },
  {
    key: 'youtubeUrl',
    label: 'YouTube',
    placeholder: 'https://www.youtube.com/...',
    hint: 'Channel, livestreams & replays',
    color: '#FF0000',
    cardTone: 'border-red-200/90 bg-red-50/55 hover:border-red-300',
    cardConnectedTone: 'border-red-400 bg-red-50/85 shadow-sm',
    inputFocus: 'focus:border-red-500 focus:ring-red-200',
    icon: FaYoutube,
    group: 'video',
  },
  {
    key: 'tiktokUrl',
    label: 'TikTok',
    placeholder: 'https://www.tiktok.com/...',
    hint: 'Short-form highlights & clips',
    color: '#111827',
    badgeGradient: 'linear-gradient(135deg, #06B6D4 0%, #111827 50%, #F43F5E 100%)',
    cardTone: 'border-fuchsia-200/90 bg-fuchsia-50/55 hover:border-fuchsia-300',
    cardConnectedTone: 'border-fuchsia-400 bg-fuchsia-50/85 shadow-sm',
    inputFocus: 'focus:border-fuchsia-500 focus:ring-fuchsia-200',
    icon: FaTiktok,
    group: 'video',
  },
  {
    key: 'whatsappUrl',
    label: 'WhatsApp',
    placeholder: 'https://api.whatsapp.com/send?phone=15551234567',
    hint: 'Direct chat or community invite',
    color: '#25D366',
    badgeGradient: 'linear-gradient(135deg, #25D366 0%, #059669 100%)',
    cardTone: 'border-emerald-200/90 bg-emerald-50/60 hover:border-emerald-300',
    cardConnectedTone: 'border-emerald-400 bg-emerald-50/90 shadow-sm',
    inputFocus: 'focus:border-emerald-500 focus:ring-emerald-200',
    icon: FaWhatsapp,
    group: 'messaging',
  },
];

function SocialUrlCard({ link, url }: { link: SocialLink; url: string }) {
  const Icon = link.icon;
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  const hasUrl = Boolean(url);

  const handleCopy = async () => {
    if (!hasUrl) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopyState('copied');
      window.setTimeout(() => setCopyState('idle'), 2000);
    } catch {
      setCopyState('error');
      window.setTimeout(() => setCopyState('idle'), 2000);
    }
  };

  return (
    <div
      className={`group relative overflow-hidden rounded-xl border-2 shadow-sm transition-all duration-200 min-w-0 flex flex-col ${
        hasUrl
          ? 'border-emerald-300 bg-emerald-50/40 motion-safe:hover:shadow-md motion-safe:hover:-translate-y-0.5 hover:border-emerald-400'
          : 'border-dashed border-amber-300 bg-amber-50/50'
      }`}
      aria-label={`${link.label}: ${hasUrl ? 'configured' : 'not set'}`}
    >
      <div
        className="absolute inset-y-0 left-0 w-1.5"
        style={{ backgroundColor: hasUrl ? link.color : '#D97706' }}
        aria-hidden="true"
      />
      <div className="relative flex flex-col flex-1 gap-3 p-4 pl-5">
        <div className="flex items-start gap-3 min-w-0">
          <span
            className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-white shadow-md ring-2 ring-white"
            style={{ backgroundColor: link.color }}
            aria-hidden="true"
          >
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p
                  className={`text-[10px] font-bold uppercase tracking-wider ${
                    hasUrl ? 'text-emerald-700/90' : 'text-amber-700/90'
                  }`}
                >
                  Network
                </p>
                <h4
                  className={`text-sm font-bold leading-snug truncate ${
                    hasUrl ? 'text-slate-900' : 'text-slate-600'
                  }`}
                >
                  {link.label}
                </h4>
              </div>
              {hasUrl ? (
                <span className="flex-shrink-0 inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-800">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                  Set
                </span>
              ) : (
                <span className="flex-shrink-0 inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Not set
                </span>
              )}
            </div>
          </div>
        </div>

        {hasUrl ? (
          <div
            className="rounded-lg border border-emerald-200/90 bg-white/90 px-2.5 py-2 min-w-0 shadow-sm"
            title={url}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700/90 mb-1">Link</p>
            <p className="text-xs font-semibold font-mono text-slate-900 truncate tracking-tight">{url}</p>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-amber-300 bg-white/60 px-2.5 py-3 flex items-center gap-2">
            <svg
              className="w-5 h-5 flex-shrink-0 text-amber-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
              />
            </svg>
            <div className="min-w-0">
              <p className="text-xs font-bold text-amber-900">No URL configured</p>
              <p className="text-[11px] text-amber-800/80 mt-0.5">Add this link on the edit page</p>
            </div>
          </div>
        )}

        {hasUrl ? (
          <div className="mt-auto flex flex-wrap items-center gap-2 pt-0.5">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-100 hover:bg-indigo-200 px-2.5 py-1.5 text-xs font-semibold text-indigo-800 transition-all duration-200 hover:scale-105 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-1"
              title={`Open ${link.label}`}
              aria-label={`Open ${link.label} link`}
            >
              <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                />
              </svg>
              Open
            </a>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-100 hover:bg-blue-200 px-2.5 py-1.5 text-xs font-semibold transition-all duration-200 hover:scale-105 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1"
              title={copyState === 'copied' ? 'Copied!' : `Copy ${link.label} URL`}
              aria-label={copyState === 'copied' ? `Copied ${link.label} URL` : `Copy ${link.label} URL`}
            >
              {copyState === 'copied' ? (
                <svg className="w-3.5 h-3.5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <svg className="w-3.5 h-3.5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                  />
                </svg>
              )}
              <span className={copyState === 'copied' ? 'text-green-700' : copyState === 'error' ? 'text-red-700' : 'text-blue-700'}>
                {copyState === 'copied' ? 'Copied' : copyState === 'error' ? 'Failed' : 'Copy'}
              </span>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

const SOCIAL_GROUPS: Array<{
  id: SocialLink['group'];
  title: string;
  subtitle: string;
  shellClass: string;
  headerBadgeClass: string;
  titleClass: string;
  pillClass: string;
  iconPath: string;
}> = [
  {
    id: 'community',
    title: 'Community & social networks',
    subtitle: 'Core profiles linked from the site footer and contact page',
    shellClass: 'border-blue-200/90 bg-gradient-to-br from-blue-50/80 via-indigo-50/40 to-white',
    headerBadgeClass: 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm',
    titleClass: 'text-blue-950',
    pillClass: 'border-blue-300 bg-blue-100 text-blue-900',
    iconPath: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z',
  },
  {
    id: 'video',
    title: 'Video & short-form media',
    subtitle: 'Channels for event livestreams, recordings, and highlights',
    shellClass: 'border-rose-200/90 bg-gradient-to-br from-rose-50/80 via-fuchsia-50/40 to-white',
    headerBadgeClass: 'bg-gradient-to-br from-rose-600 to-fuchsia-600 text-white shadow-sm',
    titleClass: 'text-rose-950',
    pillClass: 'border-rose-300 bg-rose-100 text-rose-900',
    iconPath: 'M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z',
  },
  {
    id: 'messaging',
    title: 'Direct messaging & chat',
    subtitle: 'Instant chat links so visitors can reach your team quickly',
    shellClass: 'border-emerald-200/90 bg-gradient-to-br from-emerald-50/85 via-teal-50/45 to-white',
    headerBadgeClass: 'bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-sm',
    titleClass: 'text-emerald-950',
    pillClass: 'border-emerald-300 bg-emerald-100 text-emerald-900',
    iconPath: 'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z',
  },
];

function SocialUrlInputCard({
  link,
  register,
  errorMessage,
  currentValue,
}: {
  link: SocialLink;
  register: UseFormRegister<TenantSettingsFormDTO>;
  errorMessage?: string;
  currentValue?: string;
}) {
  const Icon = link.icon;
  const trimmed = (currentValue || '').trim();
  const hasUrl = Boolean(trimmed);
  const canPreview = /^https?:\/\/.+/i.test(trimmed) && !errorMessage;

  return (
    <div
      className={`group relative overflow-hidden rounded-xl border-2 transition-all duration-200 motion-safe:hover:-translate-y-0.5 motion-safe:hover:shadow-md ${
        errorMessage
          ? 'border-red-400 bg-red-50/70'
          : hasUrl
            ? link.cardConnectedTone
            : link.cardTone
      }`}
    >
      <div
        className="absolute inset-y-0 left-0 w-1.5"
        style={{ background: errorMessage ? '#DC2626' : link.badgeGradient || link.color }}
        aria-hidden="true"
      />
      <div className="p-4 pl-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl text-white shadow-md ring-2 ring-white transition-transform duration-200 motion-safe:group-hover:scale-105"
              style={{ background: link.badgeGradient || link.color }}
              aria-hidden="true"
            >
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <label
                className="block text-sm font-bold text-slate-900 leading-tight cursor-pointer"
                htmlFor={link.key}
              >
                {link.label}
              </label>
              <p className="text-[11px] font-medium text-slate-600 truncate mt-0.5">{link.hint}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {currentValue !== undefined ? (
              hasUrl ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-800">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                  Set
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full border border-amber-300/90 bg-amber-100/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
                  Optional
                </span>
              )
            ) : null}
            {canPreview ? (
              <a
                href={trimmed}
                target="_blank"
                rel="noopener noreferrer"
                title={`Open ${link.label} in new tab`}
                aria-label={`Open ${link.label} link in new tab`}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-100 hover:bg-indigo-200 px-2 py-1 text-[11px] font-semibold text-indigo-800 transition-colors cursor-pointer"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                  />
                </svg>
                Test
              </a>
            ) : null}
          </div>
        </div>

        <div>
          <input
            id={link.key}
            type="url"
            aria-invalid={Boolean(errorMessage)}
            {...register(link.key, {
              maxLength: { value: 1024, message: `${link.label} URL must be 1024 characters or less` },
            })}
            className={`block w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition-colors focus:outline-none focus:ring-2 ${
              errorMessage
                ? 'border-red-500 focus:border-red-500 focus:ring-red-200'
                : `border-slate-300 ${link.inputFocus}`
            }`}
            placeholder={link.placeholder}
          />
          {errorMessage ? (
            <p className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-red-600">
              <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {errorMessage}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function SocialUrlInputs({
  register,
  errors,
  values,
}: {
  register: UseFormRegister<TenantSettingsFormDTO>;
  errors: FieldErrors<TenantSettingsFormDTO>;
  values?: Partial<Record<SocialUrlKey, string | null | undefined>>;
}) {
  const connectedCount = values
    ? SOCIAL_LINKS.filter((link) => Boolean((values[link.key] || '').trim())).length
    : null;

  return (
    <div className="rounded-2xl border-2 border-fuchsia-200/85 bg-gradient-to-br from-fuchsia-50/70 via-white to-sky-50/70 p-4 sm:p-6 shadow-sm space-y-5">
      {/* Header banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-fuchsia-200/70">
        <div className="flex items-start gap-3">
          <span
            className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-fuchsia-600 via-violet-600 to-sky-500 text-white shadow-md ring-2 ring-white"
            aria-hidden="true"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
              />
            </svg>
          </span>
          <div>
            <h4 className="text-base font-bold text-slate-900">Social links &amp; channels</h4>
            <p className="text-xs text-slate-600 mt-0.5">
              Displayed in the site footer, contact page, and &ldquo;Follow our journey&rdquo; sections. Leave any field blank to hide it.
            </p>
          </div>
        </div>

        {connectedCount !== null ? (
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-xs font-bold shadow-sm ${
                connectedCount > 0
                  ? 'border-emerald-300 bg-emerald-100 text-emerald-900'
                  : 'border-amber-300 bg-amber-100 text-amber-900'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${connectedCount > 0 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                aria-hidden="true"
              />
              {connectedCount} of {SOCIAL_LINKS.length} connected
            </span>
          </div>
        ) : null}
      </div>

      {/* Grouped colorful sections */}
      <div className="space-y-4">
        {SOCIAL_GROUPS.map((group) => {
          const links = SOCIAL_LINKS.filter((l) => l.group === group.id);
          const groupConnected = values
            ? links.filter((l) => Boolean((values[l.key] || '').trim())).length
            : null;
          return (
            <div
              key={group.id}
              className={`rounded-xl border-2 p-4 sm:p-5 space-y-4 ${group.shellClass}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ${group.headerBadgeClass}`}
                    aria-hidden="true"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={group.iconPath} />
                    </svg>
                  </span>
                  <div>
                    <h5 className={`text-xs font-bold uppercase tracking-wider ${group.titleClass}`}>
                      {group.title}
                    </h5>
                    <p className="text-[11px] text-slate-600">{group.subtitle}</p>
                  </div>
                </div>
                {groupConnected !== null ? (
                  <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${group.pillClass}`}>
                    {groupConnected} / {links.length} set
                  </span>
                ) : null}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {links.map((link) => (
                  <SocialUrlInputCard
                    key={link.key}
                    link={link}
                    register={register}
                    errorMessage={errors[link.key]?.message ? String(errors[link.key]?.message) : undefined}
                    currentValue={values ? values[link.key] ?? '' : undefined}
                  />
                ))}
                {group.id === 'messaging' ? (
                  <div className="rounded-xl border-2 border-dashed border-teal-300 bg-white/75 p-4 flex items-start gap-3">
                    <span
                      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-700"
                      aria-hidden="true"
                    >
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </span>
                    <div className="min-w-0 text-xs text-slate-700 space-y-1">
                      <p className="font-bold text-teal-900">WhatsApp link format</p>
                      <p className="leading-relaxed">
                        Use <span className="font-mono text-[11px] bg-teal-50 text-teal-900 px-1.5 py-0.5 rounded border border-teal-200 break-all">https://api.whatsapp.com/send?phone=15551234567</span> with the country code and digits only (no <span className="font-mono">+</span>, spaces, or dashes), or paste a WhatsApp group/channel invite URL.
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function SocialUrlList({
  values,
  variant = 'list',
}: {
  values: Partial<Record<SocialUrlKey, string | null | undefined>>;
  /** `cards` = responsive card grid; `list` = stacked rows (legacy). */
  variant?: 'list' | 'cards';
}) {
  if (variant === 'cards') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {SOCIAL_LINKS.map((link) => (
          <SocialUrlCard key={link.key} link={link} url={(values[link.key] || '').trim()} />
        ))}
      </div>
    );
  }

  return (
    <div className="sm:col-span-2 space-y-3">
      <h4 className="text-md font-medium text-gray-900">Social links</h4>
      {SOCIAL_LINKS.map((link) => {
        const Icon = link.icon;
        const url = (values[link.key] || '').trim();
        return (
          <div key={link.key} className="flex items-center gap-3">
            <span
              className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
              style={{ backgroundColor: link.color }}
              aria-hidden="true"
            >
              <Icon className="h-6 w-6" />
            </span>
            <div className="min-w-0 flex-1">
              <AdminViewFieldLabel>{link.label}</AdminViewFieldLabel>
              <dd className="mt-1.5 text-sm font-medium text-slate-900 break-all">
                {url ? (
                  <a href={url} target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:text-blue-900 underline">
                    {url}
                  </a>
                ) : (
                  'Not set'
                )}
              </dd>
            </div>
            {url ? (
              <SocialUrlListCopyButton label={link.label} url={url} />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function SocialUrlListCopyButton({ label, url }: { label: string; url: string }) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');

  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setCopyState('copied');
          window.setTimeout(() => setCopyState('idle'), 2000);
        } catch {
          setCopyState('error');
          window.setTimeout(() => setCopyState('idle'), 2000);
        }
      }}
      className="flex-shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-100 hover:bg-blue-200 px-2.5 py-1.5 text-xs font-semibold text-blue-800 transition-all duration-200 hover:scale-105 cursor-pointer"
      title={copyState === 'copied' ? 'Copied!' : `Copy ${label} URL`}
      aria-label={copyState === 'copied' ? `Copied ${label} URL` : `Copy ${label} URL`}
    >
      {copyState === 'copied' ? (
        <svg className="w-3.5 h-3.5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      ) : (
        <svg className="w-3.5 h-3.5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
          />
        </svg>
      )}
      <span className={copyState === 'copied' ? 'text-green-700' : 'text-blue-700'}>
        {copyState === 'copied' ? 'Copied' : 'Copy'}
      </span>
    </button>
  );
}
