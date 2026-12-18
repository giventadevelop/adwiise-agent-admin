'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

export type AdminLabeledIconIntent =
  | 'view'
  | 'edit'
  | 'delete'
  | 'deactivate'
  | 'remove'
  | 'upload'
  | 'copy'
  | 'external'
  | 'create'
  | 'toggle'
  | 'indigo'
  | 'amber'
  | 'violet'
  | 'cyan'
  | 'teal'
  | 'rose'
  | 'orange'
  | 'cancel'
  | 'save'
  | 'clear'
  | 'reset'
  | 'search'
  | 'pay'
  /** @deprecated Use cancel (blue) — gray maps to blue so leftovers never render slate */
  | 'gray';

type IntentStyle = {
  button: string;
  iconBox: string;
  icon: string;
  label: string;
};

const BLUE_CANCEL: IntentStyle = {
  button: 'bg-blue-100 hover:bg-blue-200',
  iconBox: 'bg-blue-200',
  icon: 'text-blue-600',
  label: 'text-blue-700',
};

const FUCHSIA_CLEAR: IntentStyle = {
  button: 'bg-fuchsia-100 hover:bg-fuchsia-200',
  iconBox: 'bg-fuchsia-200',
  icon: 'text-fuchsia-600',
  label: 'text-fuchsia-700',
};

const INTENT_STYLES: Record<AdminLabeledIconIntent, IntentStyle> = {
  view: {
    button: 'bg-green-100 hover:bg-green-200',
    iconBox: 'bg-green-200',
    icon: 'text-green-600',
    label: 'text-green-700',
  },
  edit: {
    button: 'bg-blue-100 hover:bg-blue-200',
    iconBox: 'bg-blue-200',
    icon: 'text-blue-600',
    label: 'text-blue-700',
  },
  delete: {
    button: 'bg-red-100 hover:bg-red-200',
    iconBox: 'bg-red-200',
    icon: 'text-red-600',
    label: 'text-red-700',
  },
  remove: {
    button: 'bg-red-100 hover:bg-red-200',
    iconBox: 'bg-red-200',
    icon: 'text-red-600',
    label: 'text-red-700',
  },
  deactivate: {
    button: 'bg-amber-100 hover:bg-amber-200',
    iconBox: 'bg-amber-200',
    icon: 'text-amber-600',
    label: 'text-amber-700',
  },
  upload: {
    button: 'bg-purple-100 hover:bg-purple-200',
    iconBox: 'bg-purple-200',
    icon: 'text-purple-600',
    label: 'text-purple-700',
  },
  copy: {
    button: 'bg-blue-100 hover:bg-blue-200',
    iconBox: 'bg-blue-200',
    icon: 'text-blue-700',
    label: 'text-blue-700',
  },
  external: {
    button: 'bg-green-100 hover:bg-green-200',
    iconBox: 'bg-green-200',
    icon: 'text-green-700',
    label: 'text-green-700',
  },
  create: {
    button: 'bg-indigo-100 hover:bg-indigo-200',
    iconBox: 'bg-indigo-200',
    icon: 'text-indigo-600',
    label: 'text-indigo-700',
  },
  toggle: {
    button: 'bg-teal-100 hover:bg-teal-200',
    iconBox: 'bg-teal-200',
    icon: 'text-teal-600',
    label: 'text-teal-700',
  },
  indigo: {
    button: 'bg-indigo-100 hover:bg-indigo-200',
    iconBox: 'bg-indigo-200',
    icon: 'text-indigo-600',
    label: 'text-indigo-700',
  },
  amber: {
    button: 'bg-amber-100 hover:bg-amber-200',
    iconBox: 'bg-amber-200',
    icon: 'text-amber-600',
    label: 'text-amber-700',
  },
  violet: {
    button: 'bg-violet-100 hover:bg-violet-200',
    iconBox: 'bg-violet-200',
    icon: 'text-violet-600',
    label: 'text-violet-700',
  },
  cyan: {
    button: 'bg-cyan-100 hover:bg-cyan-200',
    iconBox: 'bg-cyan-200',
    icon: 'text-cyan-700',
    label: 'text-cyan-800',
  },
  teal: {
    button: 'bg-teal-100 hover:bg-teal-200',
    iconBox: 'bg-teal-200',
    icon: 'text-teal-600',
    label: 'text-teal-700',
  },
  rose: {
    button: 'bg-rose-100 hover:bg-rose-200',
    iconBox: 'bg-rose-200',
    icon: 'text-rose-600',
    label: 'text-rose-700',
  },
  orange: {
    button: 'bg-orange-100 hover:bg-orange-200',
    iconBox: 'bg-orange-200',
    icon: 'text-orange-600',
    label: 'text-orange-700',
  },
  cancel: BLUE_CANCEL,
  /** Deprecated: same as cancel (blue) — never slate/grey */
  gray: BLUE_CANCEL,
  save: {
    button: 'bg-green-100 hover:bg-green-200',
    iconBox: 'bg-green-200',
    icon: 'text-green-600',
    label: 'text-green-700',
  },
  clear: FUCHSIA_CLEAR,
  reset: FUCHSIA_CLEAR,
  search: {
    button: 'bg-teal-100 hover:bg-teal-200',
    iconBox: 'bg-teal-200',
    icon: 'text-teal-600',
    label: 'text-teal-700',
  },
  pay: {
    button: 'bg-teal-100 hover:bg-teal-200',
    iconBox: 'bg-teal-200',
    icon: 'text-teal-600',
    label: 'text-teal-700',
  },
};

function DefaultIcon({ intent, className }: { intent: AdminLabeledIconIntent; className: string }) {
  switch (intent) {
    case 'view':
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
    case 'edit':
      return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
          />
        </svg>
      );
    case 'delete':
    case 'remove':
      return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
          />
        </svg>
      );
    case 'deactivate':
      return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
    case 'upload':
      return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
        </svg>
      );
    case 'copy':
      return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
          />
        </svg>
      );
    case 'external':
      return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
        </svg>
      );
    case 'create':
      return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
      );
    case 'cancel':
    case 'gray':
    case 'clear':
      return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      );
    case 'save':
      return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      );
    case 'reset':
      return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
          />
        </svg>
      );
    case 'search':
      return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      );
    case 'pay':
      return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
          />
        </svg>
      );
    default:
      return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
  }
}

export type AdminLabeledIconButtonProps = {
  label: string;
  intent: AdminLabeledIconIntent;
  href?: string;
  onClick?: (e: React.MouseEvent) => void;
  disabled?: boolean;
  /** md = h-14 (tables); sm = h-11 (media tiles / dense toolbars) */
  size?: 'sm' | 'md';
  className?: string;
  /** Override default intent SVG */
  icon?: ReactNode;
  type?: 'button' | 'submit';
  /** Optional tooltip text; defaults to visible label */
  title?: string;
  /** Optional accessible label; defaults to title or visible label */
  ariaLabel?: string;
};

/**
 * Premium admin/public action control: tinted bar + icon box + visible text label.
 * Prefer this over icon-only squares for CRUD and ambiguous actions.
 */
export default function AdminLabeledIconButton({
  label,
  intent,
  href,
  onClick,
  disabled = false,
  size = 'md',
  className = '',
  icon,
  type = 'button',
  title,
  ariaLabel,
}: AdminLabeledIconButtonProps) {
  const colors = INTENT_STYLES[intent];
  const height = size === 'sm' ? 'h-11' : 'h-14';
  const iconBox = size === 'sm' ? 'w-8 h-8' : 'w-10 h-10';
  const iconSize = size === 'sm' ? 'w-5 h-5' : 'w-6 h-6';
  const pad = size === 'sm' ? 'px-3' : 'px-4';
  const classes =
    `inline-flex flex-shrink-0 ${height} ${pad} rounded-xl ${colors.button} items-center justify-center gap-2 sm:gap-3 transition-all duration-300 hover:scale-105 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-400 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100 ${className}`.trim();

  const content = (
    <>
      <div className={`flex-shrink-0 ${iconBox} rounded-lg ${colors.iconBox} flex items-center justify-center`}>
        {icon ?? <DefaultIcon intent={intent} className={`${iconSize} ${colors.icon}`} />}
      </div>
      <span className={`text-sm font-semibold tracking-tight ${colors.label}`}>{label}</span>
    </>
  );

  const resolvedTitle = title ?? label;
  const resolvedAriaLabel = ariaLabel ?? resolvedTitle;

  if (href && !disabled) {
    return (
      <Link href={href} onClick={onClick} className={classes} title={resolvedTitle} aria-label={resolvedAriaLabel}>
        {content}
      </Link>
    );
  }

  return (
    <button type={type} onClick={onClick} disabled={disabled} className={classes} title={resolvedTitle} aria-label={resolvedAriaLabel}>
      {content}
    </button>
  );
}

/** Catalog / roster row actions with visible labels. */
export function CatalogRowActions({
  onEdit,
  onDeactivate,
  onRemove,
  editLabel = 'Edit',
  deactivateLabel = 'Deactivate',
  removeLabel = 'Remove',
  size = 'sm',
}: {
  onEdit: () => void;
  onDeactivate: () => void;
  onRemove: () => void;
  editLabel?: string;
  deactivateLabel?: string;
  removeLabel?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2" onClick={(e) => e.stopPropagation()}>
      <AdminLabeledIconButton label={editLabel} intent="edit" size={size} onClick={onEdit} />
      <AdminLabeledIconButton label={deactivateLabel} intent="deactivate" size={size} onClick={onDeactivate} />
      <AdminLabeledIconButton label={removeLabel} intent="remove" size={size} onClick={onRemove} />
    </div>
  );
}

export type AdminFormActionBarProps = {
  onCancel?: () => void;
  onPrimary?: () => void;
  cancelLabel?: string;
  primaryLabel?: string;
  /** save | create | delete | pay — primary button intent */
  primaryIntent?: 'save' | 'create' | 'delete' | 'pay' | 'upload';
  primaryType?: 'button' | 'submit';
  primaryDisabled?: boolean;
  cancelDisabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
};

/**
 * Standard Cancel + primary footer (Save/Create/Delete).
 * Cancel is always blue; never grey.
 */
export function AdminFormActionBar({
  onCancel,
  onPrimary,
  cancelLabel = 'Cancel',
  primaryLabel = 'Save',
  primaryIntent = 'save',
  primaryType = 'button',
  primaryDisabled = false,
  cancelDisabled = false,
  size = 'md',
  className = '',
}: AdminFormActionBarProps) {
  return (
    <div className={`flex flex-wrap gap-3 justify-end ${className}`.trim()}>
      {onCancel && (
        <AdminLabeledIconButton
          label={cancelLabel}
          intent="cancel"
          size={size}
          onClick={onCancel}
          disabled={cancelDisabled}
        />
      )}
      {(onPrimary || primaryType === 'submit') && (
        <AdminLabeledIconButton
          label={primaryLabel}
          intent={primaryIntent}
          size={size}
          onClick={onPrimary}
          type={primaryType}
          disabled={primaryDisabled}
        />
      )}
    </div>
  );
}
