import React from 'react';

/**
 * Thin wrapper: show children as a stacked card list on small screens,
 * and optionally hide a sibling desktop table via className on the caller.
 * Prefer pairing with `hidden md:block` on the table and this as `md:hidden`.
 */
export default function AdminMobileCardList({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`md:hidden space-y-4 ${className}`.trim()}>
      {children}
    </div>
  );
}
