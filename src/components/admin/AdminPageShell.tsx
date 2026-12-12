import React from 'react';

const MAX_WIDTH_CLASS = {
  none: 'max-w-none',
  '5xl': 'max-w-5xl',
  '6xl': 'max-w-6xl',
  '7xl': 'max-w-7xl',
} as const;

export type AdminPageShellMaxWidth = keyof typeof MAX_WIDTH_CLASS;

/**
 * Shared admin page width + horizontal padding.
 * Prefer this over ad-hoc max-w-* px-8 / w-[80%] shells.
 * Do not set paddingTop here — tenant chrome clearance lives in the admin layout.
 */
export default function AdminPageShell({
  children,
  maxWidth = '5xl',
  className = '',
}: {
  children: React.ReactNode;
  maxWidth?: AdminPageShellMaxWidth;
  className?: string;
}) {
  return (
    <div
      className={`w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 ${MAX_WIDTH_CLASS[maxWidth]} ${className}`.trim()}
    >
      {children}
    </div>
  );
}
