'use client';

import React from 'react';

export interface CompetitionAuthGateProps {
  /** True when the visitor has an authenticated session. */
  signedIn: boolean;
  /** True when the site can offer a working sign-in flow. */
  signInAvailable: boolean;
  /** Sign-in URL (include redirect_url when available). */
  signInHref?: string;
  /** Hub / competitions home for “back” when auth is disabled. */
  competitionsHref: string;
  /** Copy for the signed-out + auth-available card. */
  title?: string;
  description?: string;
  LinkComponent?: React.ElementType;
  children: React.ReactNode;
}

/**
 * Soft gate for pages that need a signed-in user (e.g. My registrations).
 * Never hard-redirects — shows an in-page card instead.
 */
export default function CompetitionAuthGate({
  signedIn,
  signInAvailable,
  signInHref = '/sign-in',
  competitionsHref,
  title = 'Sign in to view your registrations',
  description = 'Your competition registrations are tied to your account. Sign in to see them here.',
  LinkComponent = 'a',
  children,
}: CompetitionAuthGateProps) {
  const Link = LinkComponent;

  if (signedIn) {
    return <>{children}</>;
  }

  if (signInAvailable) {
    return (
      <div className="sf-competition-card sf-competition-auth-gate">
        <h2 className="sf-competition-auth-gate-title">{title}</h2>
        <p className="sf-muted">{description}</p>
        <div className="sf-competition-auth-gate-actions">
          <Link href={signInHref} className="sf-competition-auth-gate-primary">
            Sign in
          </Link>
          <Link href={competitionsHref} className="sf-competition-auth-gate-secondary">
            Back to competitions
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="sf-competition-card sf-competition-auth-gate">
      <h2 className="sf-competition-auth-gate-title">Sign-in not available</h2>
      <p className="sf-muted">
        Sign-in is not enabled on this site, so personal registrations cannot be shown here.
      </p>
      <div className="sf-competition-auth-gate-actions">
        <Link href={competitionsHref} className="sf-competition-auth-gate-primary">
          Back to competitions
        </Link>
      </div>
    </div>
  );
}
