import Link from 'next/link';
import type { ReactNode } from 'react';

export interface StatusPanelAction {
  href: string;
  label: string;
  variant?: 'primary' | 'secondary' | 'quiet';
}

/** Full-page message card used for "not found" and load errors (server-renderable). */
export default function StatusPanel({
  tone,
  title,
  message,
  hint,
  actions,
}: {
  tone: 'neutral' | 'error';
  title: string;
  message: ReactNode;
  hint?: ReactNode;
  actions: StatusPanelAction[];
}) {
  return (
    <div className="sf-root sf-status-page" data-sf-feature="status">
      <div className="sf-card sf-status-card">
        <svg className={tone === 'error' ? 'sf-status-icon is-error' : 'sf-status-icon'} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
          {tone === 'error' ? (
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          ) : (
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          )}
        </svg>
        <h1 className="sf-title">{title}</h1>
        <p className="sf-muted">{message}</p>
        <div className="sf-stack sf-stack--tight sf-status-actions">
          {actions.map((a) => (
            <Link key={a.href + a.label} href={a.href} className={`sf-button sf-button--${a.variant ?? 'secondary'}`}>
              {a.label}
            </Link>
          ))}
        </div>
        {hint && <p className="sf-muted sf-small sf-status-hint">{hint}</p>}
      </div>
    </div>
  );
}
