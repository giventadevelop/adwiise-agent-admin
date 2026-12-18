import type { ReactNode } from 'react';
import type { AdminViewToneName } from './AdminViewSectionCard';

export type AdminPageHeroTone =
  | 'indigo-teal'
  | 'sky-indigo'
  | 'emerald-teal'
  | 'violet-fuchsia'
  | 'amber-rose'
  | 'blue-indigo';

export interface AdminPageHeroBadge {
  label: string;
  tone?: AdminViewToneName;
  icon?: ReactNode;
  uppercase?: boolean;
}

const HERO_TONE_CLASS: Record<AdminPageHeroTone, string> = {
  'indigo-teal': 'border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-teal-50',
  'sky-indigo': 'border-sky-200 bg-gradient-to-br from-sky-50 via-white to-indigo-50',
  'emerald-teal': 'border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-teal-50',
  'violet-fuchsia': 'border-violet-200 bg-gradient-to-br from-violet-50 via-white to-fuchsia-50',
  'amber-rose': 'border-amber-200 bg-gradient-to-br from-amber-50 via-white to-rose-50',
  'blue-indigo': 'border-blue-200 bg-gradient-to-br from-blue-50 via-white to-indigo-50',
};

const BADGE_TONE_CLASS: Record<AdminViewToneName, string> = {
  indigo: 'bg-indigo-100 text-indigo-800 border-indigo-300',
  teal: 'bg-teal-100 text-teal-800 border-teal-300',
  amber: 'bg-amber-100 text-amber-900 border-amber-300',
  emerald: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  violet: 'bg-violet-100 text-violet-800 border-violet-300',
  sky: 'bg-sky-100 text-sky-800 border-sky-300',
  blue: 'bg-blue-100 text-blue-800 border-blue-300',
  rose: 'bg-rose-100 text-rose-800 border-rose-300',
  cyan: 'bg-cyan-100 text-cyan-900 border-cyan-300',
  fuchsia: 'bg-fuchsia-100 text-fuchsia-800 border-fuchsia-300',
  orange: 'bg-orange-100 text-orange-900 border-orange-300',
  green: 'bg-green-100 text-green-800 border-green-300',
};

/**
 * Shared gradient hero header for /admin pages.
 * Matches the visual grammar of /admin/tenant-management/organizations/move-tenant.
 */
export default function AdminPageHero({
  title,
  description,
  badges,
  actions,
  titleAddon,
  footer,
  tone = 'indigo-teal',
  className = 'mb-8',
}: {
  title: ReactNode;
  description?: ReactNode;
  badges?: AdminPageHeroBadge[];
  actions?: ReactNode;
  titleAddon?: ReactNode;
  footer?: ReactNode;
  tone?: AdminPageHeroTone;
  className?: string;
}) {
  return (
    <header
      className={`rounded-3xl border-2 ${HERO_TONE_CLASS[tone]} p-5 sm:p-7 shadow-sm ${className}`.trim()}
    >
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
        <div className="min-w-0 flex-1">
          {badges && badges.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 mb-3">
              {badges.map((badge, idx) => (
                <span
                  key={`${badge.label}-${idx}`}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                    badge.uppercase ? 'uppercase tracking-wide' : ''
                  } ${BADGE_TONE_CLASS[badge.tone ?? 'indigo']}`.trim()}
                >
                  {badge.icon ? <span aria-hidden="true">{badge.icon}</span> : null}
                  {badge.label}
                </span>
              ))}
            </div>
          ) : null}

          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight">
              {title}
            </h1>
            {titleAddon}
          </div>

          {description ? (
            <div className="mt-2 text-sm text-slate-600 max-w-3xl leading-relaxed">
              {description}
            </div>
          ) : null}
        </div>

        {actions ? (
          <div className="flex flex-col sm:flex-row flex-wrap gap-3 flex-shrink-0">
            {actions}
          </div>
        ) : null}
      </div>

      {footer ? <div className="mt-5">{footer}</div> : null}
    </header>
  );
}
