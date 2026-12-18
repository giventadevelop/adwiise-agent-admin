import type { ReactNode } from 'react';

export type AdminViewSectionTone = {
  shell: string;
  header: string;
  iconBox: string;
  title: string;
  subtitle: string;
};

/** Preset color tones for admin detail/view section cards. */
export const ADMIN_VIEW_TONES = {
  indigo: {
    shell: 'border-indigo-200 bg-indigo-50/40',
    header: 'border-indigo-200 bg-indigo-100/70',
    iconBox: 'bg-indigo-200 text-indigo-700',
    title: 'text-indigo-950',
    subtitle: 'text-indigo-800/80',
  },
  teal: {
    shell: 'border-teal-200 bg-teal-50/40',
    header: 'border-teal-200 bg-teal-100/70',
    iconBox: 'bg-teal-200 text-teal-700',
    title: 'text-teal-950',
    subtitle: 'text-teal-800/80',
  },
  amber: {
    shell: 'border-amber-200 bg-amber-50/40',
    header: 'border-amber-200 bg-amber-100/70',
    iconBox: 'bg-amber-200 text-amber-800',
    title: 'text-amber-950',
    subtitle: 'text-amber-900/80',
  },
  emerald: {
    shell: 'border-emerald-200 bg-emerald-50/40',
    header: 'border-emerald-200 bg-emerald-100/70',
    iconBox: 'bg-emerald-200 text-emerald-800',
    title: 'text-emerald-950',
    subtitle: 'text-emerald-900/80',
  },
  violet: {
    shell: 'border-violet-200 bg-violet-50/40',
    header: 'border-violet-200 bg-violet-100/70',
    iconBox: 'bg-violet-200 text-violet-800',
    title: 'text-violet-950',
    subtitle: 'text-violet-900/80',
  },
  sky: {
    shell: 'border-sky-200 bg-sky-50/40',
    header: 'border-sky-200 bg-sky-100/70',
    iconBox: 'bg-sky-200 text-sky-800',
    title: 'text-sky-950',
    subtitle: 'text-sky-900/80',
  },
  blue: {
    shell: 'border-blue-200 bg-blue-50/50',
    header: 'border-blue-200 bg-blue-100/70',
    iconBox: 'bg-blue-200 text-blue-700',
    title: 'text-blue-950',
    subtitle: 'text-blue-900/80',
  },
  rose: {
    shell: 'border-rose-200 bg-rose-50/50',
    header: 'border-rose-200 bg-rose-100/70',
    iconBox: 'bg-rose-200 text-rose-800',
    title: 'text-rose-950',
    subtitle: 'text-rose-900/80',
  },
  cyan: {
    shell: 'border-cyan-200 bg-cyan-50/50',
    header: 'border-cyan-200 bg-cyan-100/70',
    iconBox: 'bg-cyan-200 text-cyan-800',
    title: 'text-cyan-950',
    subtitle: 'text-cyan-900/80',
  },
  fuchsia: {
    shell: 'border-fuchsia-200 bg-fuchsia-50/40',
    header: 'border-fuchsia-200 bg-fuchsia-100/70',
    iconBox: 'bg-fuchsia-200 text-fuchsia-800',
    title: 'text-fuchsia-950',
    subtitle: 'text-fuchsia-900/80',
  },
  orange: {
    shell: 'border-orange-200 bg-orange-50/40',
    header: 'border-orange-200 bg-orange-100/70',
    iconBox: 'bg-orange-200 text-orange-800',
    title: 'text-orange-950',
    subtitle: 'text-orange-900/80',
  },
  green: {
    shell: 'border-green-200 bg-green-50/50',
    header: 'border-green-200 bg-green-100/70',
    iconBox: 'bg-green-200 text-green-800',
    title: 'text-green-950',
    subtitle: 'text-green-900/80',
  },
} as const satisfies Record<string, AdminViewSectionTone>;

export type AdminViewToneName = keyof typeof ADMIN_VIEW_TONES;

/** Shared field subheading look for admin view pages (bold indigo + accent bar). */
export const ADMIN_VIEW_FIELD_LABEL_CLASS =
  'text-xs font-bold uppercase tracking-wider text-indigo-900';

export function AdminViewFieldLabel({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <dt className={`flex items-center gap-2 ${ADMIN_VIEW_FIELD_LABEL_CLASS} ${className}`.trim()}>
      <span className="inline-block w-1 h-3.5 rounded-full bg-indigo-500 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </dt>
  );
}

export function AdminViewField({
  label,
  children,
  wide,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={wide ? 'sm:col-span-2 min-w-0' : 'min-w-0'}>
      <AdminViewFieldLabel>{label}</AdminViewFieldLabel>
      <dd className="mt-1.5 text-sm font-medium text-slate-900 break-words">{children}</dd>
    </div>
  );
}

export function AdminViewSectionCard({
  title,
  subtitle,
  icon,
  tone,
  children,
  id,
  className = '',
  bodyClassName = '',
}: {
  title: string;
  subtitle?: string;
  icon: ReactNode;
  tone: AdminViewSectionTone;
  children: ReactNode;
  id?: string;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section
      id={id}
      className={`rounded-2xl border-2 shadow-sm overflow-hidden transition-shadow duration-200 hover:shadow-md ${tone.shell} ${className}`}
    >
      <div className={`px-5 py-4 border-b ${tone.header} flex items-start gap-3`}>
        <div
          className={`flex-shrink-0 w-11 h-11 rounded-xl flex items-center justify-center ${tone.iconBox}`}
          aria-hidden="true"
        >
          {icon}
        </div>
        <div className="min-w-0">
          <h2 className={`text-lg font-bold tracking-tight ${tone.title}`}>{title}</h2>
          {subtitle ? <p className={`mt-0.5 text-sm ${tone.subtitle}`}>{subtitle}</p> : null}
        </div>
      </div>
      <div className={`px-5 py-5 bg-white/90 space-y-4 ${bodyClassName}`.trim()}>{children}</div>
    </section>
  );
}

/** Nested color panel inside an AdminViewSectionCard body. */
export function AdminViewSubsection({
  title,
  tone,
  children,
  className = '',
}: {
  title: string;
  tone: AdminViewSectionTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border-2 p-4 sm:p-5 shadow-sm transition-shadow duration-200 hover:shadow-md ${tone.shell} ${className}`}
    >
      <div className="flex items-center gap-2 mb-4">
        <span className={`inline-flex h-2.5 w-2.5 rounded-full flex-shrink-0 ${tone.iconBox.split(' ')[0]}`} aria-hidden="true" />
        <h3 className={`text-sm font-bold uppercase tracking-wide ${tone.title}`}>{title}</h3>
      </div>
      <div className={`rounded-lg border ${tone.header} bg-white/85 p-3 sm:p-4`}>{children}</div>
    </div>
  );
}

export function AdminViewStatTile({
  label,
  value,
  hint,
  tone,
  href,
}: {
  label: string;
  value: string;
  hint?: string;
  tone: string;
  href?: string;
}) {
  const inner = (
    <>
      <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{label}</p>
      <p className="mt-1 text-xl font-bold tracking-tight truncate">{value}</p>
      {hint ? <p className="mt-1 text-xs opacity-75">{hint}</p> : null}
    </>
  );
  if (href) {
    return (
      <a
        href={href}
        className={`block rounded-2xl border-2 p-4 cursor-pointer transition-all duration-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-400 ${tone}`}
      >
        {inner}
      </a>
    );
  }
  return <div className={`rounded-2xl border-2 p-4 ${tone}`}>{inner}</div>;
}
