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
  color: string;
  icon: IconType;
};

export const SOCIAL_LINKS: SocialLink[] = [
  { key: 'facebookUrl', label: 'Facebook', placeholder: 'https://www.facebook.com/...', color: '#1877F2', icon: FaFacebook },
  { key: 'instagramUrl', label: 'Instagram', placeholder: 'https://www.instagram.com/...', color: '#E1306C', icon: FaInstagram },
  { key: 'twitterUrl', label: 'X', placeholder: 'https://x.com/...', color: '#111827', icon: FaTwitter },
  { key: 'linkedinUrl', label: 'LinkedIn', placeholder: 'https://www.linkedin.com/...', color: '#0A66C2', icon: FaLinkedin },
  { key: 'youtubeUrl', label: 'YouTube', placeholder: 'https://www.youtube.com/...', color: '#FF0000', icon: FaYoutube },
  { key: 'tiktokUrl', label: 'TikTok', placeholder: 'https://www.tiktok.com/...', color: '#111827', icon: FaTiktok },
  { key: 'whatsappUrl', label: 'WhatsApp', placeholder: 'https://api.whatsapp.com/send?phone=9188934773', color: '#25D366', icon: FaWhatsapp },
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

export function SocialUrlInputs({
  register,
  errors,
}: {
  register: UseFormRegister<TenantSettingsFormDTO>;
  errors: FieldErrors<TenantSettingsFormDTO>;
}) {
  return (
    <div className="space-y-3">
      <h4 className="text-md font-medium text-gray-900">Social links</h4>
      {SOCIAL_LINKS.map((link) => {
        const Icon = link.icon;
        const error = errors[link.key];
        return (
          <div key={link.key} className="flex items-start gap-3">
            <span
              className="mt-1 flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
              style={{ backgroundColor: link.color }}
              aria-hidden="true"
            >
              <Icon className="h-6 w-6" />
            </span>
            <div className="min-w-0 flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor={link.key}>
                {link.label} URL
              </label>
              <input
                id={link.key}
                type="url"
                {...register(link.key, {
                  maxLength: { value: 1024, message: `${link.label} URL must be 1024 characters or less` },
                })}
                className="block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                placeholder={link.placeholder}
              />
              {error?.message ? <p className="mt-1 text-sm text-red-600">{String(error.message)}</p> : null}
            </div>
          </div>
        );
      })}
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
