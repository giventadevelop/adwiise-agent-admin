import type { ReactNode } from 'react';
import Link from 'next/link';

export type AdminBreadcrumbTone =
  | 'indigo'
  | 'sky'
  | 'teal'
  | 'violet'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'blue'
  | 'cyan'
  | 'fuchsia';

export type AdminBreadcrumbAccent =
  | 'indigo-teal'
  | 'indigo-violet'
  | 'sky-emerald'
  | 'rose-amber'
  | 'blue-cyan'
  | 'emerald-teal';

export interface AdminBreadcrumbItem {
  label: string;
  href?: string;
  icon?: ReactNode;
  tone?: AdminBreadcrumbTone;
}

const ACCENT_BAR_CLASS: Record<AdminBreadcrumbAccent, string> = {
  'indigo-teal': 'border-indigo-200/80 bg-gradient-to-r from-indigo-50/90 via-white to-teal-50/90',
  'indigo-violet': 'border-indigo-200/80 bg-gradient-to-r from-indigo-50/90 via-white to-violet-50/90',
  'sky-emerald': 'border-sky-200/80 bg-gradient-to-r from-sky-50/90 via-white to-emerald-50/90',
  'rose-amber': 'border-rose-200/80 bg-gradient-to-r from-rose-50/90 via-white to-amber-50/90',
  'blue-cyan': 'border-blue-200/80 bg-gradient-to-r from-blue-50/90 via-white to-cyan-50/90',
  'emerald-teal': 'border-emerald-200/80 bg-gradient-to-r from-emerald-50/90 via-white to-teal-50/90',
};

const LINK_TONE_CLASS: Record<
  AdminBreadcrumbTone,
  { pill: string; icon: string; ring: string; chevron: string }
> = {
  indigo: {
    pill: 'border-indigo-300 bg-indigo-100 hover:bg-indigo-200 text-indigo-800',
    icon: 'bg-indigo-200 text-indigo-700',
    ring: 'focus-visible:ring-indigo-500',
    chevron: 'text-indigo-400',
  },
  sky: {
    pill: 'border-sky-300 bg-sky-100 hover:bg-sky-200 text-sky-800',
    icon: 'bg-sky-200 text-sky-700',
    ring: 'focus-visible:ring-sky-500',
    chevron: 'text-sky-400',
  },
  teal: {
    pill: 'border-teal-300 bg-teal-100 hover:bg-teal-200 text-teal-800',
    icon: 'bg-teal-200 text-teal-700',
    ring: 'focus-visible:ring-teal-500',
    chevron: 'text-teal-400',
  },
  violet: {
    pill: 'border-violet-300 bg-violet-100 hover:bg-violet-200 text-violet-800',
    icon: 'bg-violet-200 text-violet-700',
    ring: 'focus-visible:ring-violet-500',
    chevron: 'text-violet-400',
  },
  emerald: {
    pill: 'border-emerald-300 bg-emerald-100 hover:bg-emerald-200 text-emerald-800',
    icon: 'bg-emerald-200 text-emerald-700',
    ring: 'focus-visible:ring-emerald-500',
    chevron: 'text-emerald-400',
  },
  amber: {
    pill: 'border-amber-300 bg-amber-100 hover:bg-amber-200 text-amber-900',
    icon: 'bg-amber-200 text-amber-800',
    ring: 'focus-visible:ring-amber-500',
    chevron: 'text-amber-500',
  },
  rose: {
    pill: 'border-rose-300 bg-rose-100 hover:bg-rose-200 text-rose-800',
    icon: 'bg-rose-200 text-rose-700',
    ring: 'focus-visible:ring-rose-500',
    chevron: 'text-rose-400',
  },
  blue: {
    pill: 'border-blue-300 bg-blue-100 hover:bg-blue-200 text-blue-800',
    icon: 'bg-blue-200 text-blue-700',
    ring: 'focus-visible:ring-blue-500',
    chevron: 'text-blue-400',
  },
  cyan: {
    pill: 'border-cyan-300 bg-cyan-100 hover:bg-cyan-200 text-cyan-900',
    icon: 'bg-cyan-200 text-cyan-800',
    ring: 'focus-visible:ring-cyan-500',
    chevron: 'text-cyan-400',
  },
  fuchsia: {
    pill: 'border-fuchsia-300 bg-fuchsia-100 hover:bg-fuchsia-200 text-fuchsia-800',
    icon: 'bg-fuchsia-200 text-fuchsia-700',
    ring: 'focus-visible:ring-fuchsia-500',
    chevron: 'text-fuchsia-400',
  },
};

const CURRENT_TONE_CLASS: Record<AdminBreadcrumbTone, { pill: string; icon: string }> = {
  indigo: { pill: 'border-indigo-700 bg-indigo-600 text-white', icon: 'bg-indigo-500 text-white' },
  sky: { pill: 'border-sky-700 bg-sky-600 text-white', icon: 'bg-sky-500 text-white' },
  teal: { pill: 'border-teal-700 bg-teal-600 text-white', icon: 'bg-teal-500 text-white' },
  violet: { pill: 'border-violet-700 bg-violet-600 text-white', icon: 'bg-violet-500 text-white' },
  emerald: { pill: 'border-emerald-700 bg-emerald-600 text-white', icon: 'bg-emerald-500 text-white' },
  amber: { pill: 'border-amber-800 bg-amber-700 text-white', icon: 'bg-amber-600 text-white' },
  rose: { pill: 'border-rose-700 bg-rose-600 text-white', icon: 'bg-rose-500 text-white' },
  blue: { pill: 'border-blue-700 bg-blue-600 text-white', icon: 'bg-blue-500 text-white' },
  cyan: { pill: 'border-cyan-800 bg-cyan-700 text-white', icon: 'bg-cyan-600 text-white' },
  fuchsia: { pill: 'border-fuchsia-700 bg-fuchsia-600 text-white', icon: 'bg-fuchsia-500 text-white' },
};

const DEFAULT_ANCESTOR_TONES: AdminBreadcrumbTone[] = ['indigo', 'sky', 'violet', 'amber', 'blue', 'emerald'];

function HomeIcon() {
  return (
    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
      />
    </svg>
  );
}

/**
 * Shared colorful pill-trail breadcrumb for /admin pages.
 * Matches the visual grammar of /admin/tenant-management/organizations/move-tenant.
 * Server- and client-component safe.
 */
export default function AdminBreadcrumb({
  items,
  accent = 'indigo-teal',
  className = 'mb-6',
}: {
  items: AdminBreadcrumbItem[];
  accent?: AdminBreadcrumbAccent;
  className?: string;
}) {
  if (!items.length) return null;

  return (
    <nav
      className={`rounded-2xl border-2 ${ACCENT_BAR_CLASS[accent]} px-3 py-2.5 sm:px-4 shadow-sm ${className}`.trim()}
      aria-label="Breadcrumb"
    >
      <ol className="flex items-center flex-wrap gap-2">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          const isHomeLink = idx === 0 && item.href === '/admin';
          const resolvedIcon = item.icon ?? (isHomeLink ? <HomeIcon /> : null);
          const tone: AdminBreadcrumbTone =
            item.tone ?? (isLast ? 'teal' : DEFAULT_ANCESTOR_TONES[idx % DEFAULT_ANCESTOR_TONES.length]);
          const linkStyle = LINK_TONE_CLASS[tone];
          const currentStyle = CURRENT_TONE_CLASS[tone];

          return (
            <li
              key={`${item.label}-${idx}`}
              className="contents"
            >
              {idx > 0 ? (
                <span
                  className={`inline-flex items-center ${LINK_TONE_CLASS[items[idx - 1].tone ?? DEFAULT_ANCESTOR_TONES[(idx - 1) % DEFAULT_ANCESTOR_TONES.length]].chevron}`}
                  aria-hidden="true"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                  </svg>
                </span>
              ) : null}

              {isLast || !item.href ? (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  title={item.label}
                  className={`inline-flex items-center gap-2 rounded-xl border ${currentStyle.pill} px-3 py-1.5 text-xs sm:text-sm font-bold shadow-sm max-w-[260px] sm:max-w-[360px]`}
                >
                  {resolvedIcon ? (
                    <span
                      className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-lg ${currentStyle.icon}`}
                      aria-hidden="true"
                    >
                      {resolvedIcon}
                    </span>
                  ) : null}
                  <span className="truncate">{item.label}</span>
                </span>
              ) : (
                <Link
                  href={item.href}
                  title={item.label}
                  className={`inline-flex items-center gap-2 rounded-xl border ${linkStyle.pill} px-3 py-1.5 text-xs sm:text-sm font-semibold shadow-sm cursor-pointer transition-all duration-200 motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 ${linkStyle.ring} focus-visible:ring-offset-1 max-w-[240px] sm:max-w-[320px]`}
                >
                  {resolvedIcon ? (
                    <span
                      className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-lg ${linkStyle.icon}`}
                      aria-hidden="true"
                    >
                      {resolvedIcon}
                    </span>
                  ) : null}
                  <span className="truncate">{item.label}</span>
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
