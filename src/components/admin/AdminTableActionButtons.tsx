'use client';

import Link from 'next/link';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';

interface AdminTableActionButtonsProps {
  viewHref?: string;
  onView?: () => void;
  editHref?: string;
  onEdit?: () => void;
  onDelete?: () => void;
  viewTitle?: string;
  editTitle?: string;
  deleteTitle?: string;
  /** compact < default < large — used when showLabels is false */
  size?: 'compact' | 'default' | 'large';
  /** @deprecated use size="compact" */
  compact?: boolean;
  /**
   * Show a visible text label beside each icon (View / Edit / Delete).
   * Defaults to true app-wide; set false only for true chrome (rare).
   */
  showLabels?: boolean;
  viewLabel?: string;
  editLabel?: string;
  deleteLabel?: string;
}

export default function AdminTableActionButtons({
  viewHref,
  onView,
  editHref,
  onEdit,
  onDelete,
  viewTitle = 'View details',
  editTitle = 'Edit',
  deleteTitle = 'Delete',
  size,
  compact = false,
  showLabels = true,
  viewLabel = 'View',
  editLabel = 'Edit',
  deleteLabel = 'Delete',
}: AdminTableActionButtonsProps) {
  if (showLabels) {
    const btnSize = size === 'compact' || compact ? 'sm' : 'md';
    return (
      <div className="flex flex-wrap items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
        {(viewHref || onView) && (
          <AdminLabeledIconButton
            label={viewLabel}
            title={viewTitle}
            ariaLabel={viewTitle}
            intent="view"
            size={btnSize}
            href={viewHref}
            onClick={onView && !viewHref ? onView : undefined}
          />
        )}
        {(editHref || onEdit) && (
          <AdminLabeledIconButton
            label={editLabel}
            title={editTitle}
            ariaLabel={editTitle}
            intent="edit"
            size={btnSize}
            href={editHref}
            onClick={onEdit && !editHref ? onEdit : undefined}
          />
        )}
        {onDelete && (
          <AdminLabeledIconButton
            label={deleteLabel}
            title={deleteTitle}
            ariaLabel={deleteTitle}
            intent="delete"
            size={btnSize}
            onClick={onDelete}
          />
        )}
      </div>
    );
  }

  const resolved = size || (compact ? 'compact' : 'default');
  const box =
    resolved === 'large'
      ? 'w-20 h-20 sm:w-24 sm:h-24'
      : resolved === 'compact'
        ? 'w-10 h-10'
        : 'w-10 h-10 sm:w-14 sm:h-14';
  const icon =
    resolved === 'large'
      ? 'w-12 h-12 sm:w-14 sm:h-14'
      : resolved === 'compact'
        ? 'w-5 h-5'
        : 'w-6 h-6 sm:w-10 sm:h-10';

  const eyeSvg = (
    <svg className={`${icon} text-green-700`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
      />
    </svg>
  );

  return (
    <div className="flex flex-wrap items-center gap-2 sm:gap-3" onClick={(e) => e.stopPropagation()}>
      {viewHref && (
        <Link
          href={viewHref}
          className={`flex-shrink-0 ${box} rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center transition-all duration-300 hover:scale-110`}
          title={viewTitle}
          aria-label={viewTitle}
        >
          {eyeSvg}
        </Link>
      )}
      {onView && !viewHref && (
        <button
          type="button"
          onClick={onView}
          className={`flex-shrink-0 ${box} rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center transition-all duration-300 hover:scale-110`}
          title={viewTitle}
          aria-label={viewTitle}
        >
          {eyeSvg}
        </button>
      )}
      {editHref && (
        <Link
          href={editHref}
          className={`flex-shrink-0 ${box} rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center transition-all duration-300 hover:scale-110`}
          title={editTitle}
          aria-label={editTitle}
        >
          <svg className={`${icon} text-blue-500`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
            />
          </svg>
        </Link>
      )}
      {onEdit && !editHref && (
        <button
          type="button"
          onClick={onEdit}
          className={`flex-shrink-0 ${box} rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center transition-all duration-300 hover:scale-110`}
          title={editTitle}
          aria-label={editTitle}
        >
          <svg className={`${icon} text-blue-500`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
            />
          </svg>
        </button>
      )}
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          className={`flex-shrink-0 ${box} rounded-xl bg-red-100 hover:bg-red-200 flex items-center justify-center transition-all duration-300 hover:scale-110`}
          title={deleteTitle}
          aria-label={deleteTitle}
        >
          <svg className={`${icon} text-red-500`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
            />
          </svg>
        </button>
      )}
    </div>
  );
}
