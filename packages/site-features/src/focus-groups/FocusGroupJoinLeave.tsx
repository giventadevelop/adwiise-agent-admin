'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { SfActionResult } from './types';

export interface FocusGroupJoinLeaveProps {
  focusGroupId: number;
  groupName: string;
  signedIn: boolean;
  isActiveMember: boolean;
  isPending: boolean;
  join: (focusGroupId: number) => Promise<SfActionResult>;
  leave: (focusGroupId: number) => Promise<SfActionResult>;
  redirectUrl: string;
  signInPath?: string;
  signUpPath?: string;
}

export default function FocusGroupJoinLeave(props: FocusGroupJoinLeaveProps) {
  const { focusGroupId, groupName, signedIn, isActiveMember, isPending, join, leave, redirectUrl } = props;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<SfActionResult>) => {
    setBusy(true);
    setError(null);
    try {
      const r = await fn();
      if (r.ok) router.refresh();
      else setError(r.error);
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  if (!signedIn) {
    const back = encodeURIComponent(redirectUrl);
    return (
      <div className="sf-fg-actions">
        <Link href={`${props.signInPath ?? '/sign-in'}?redirect_url=${back}`} className="sf-button sf-button--primary">Sign in to join</Link>
        <Link href={`${props.signUpPath ?? '/sign-up'}?redirect_url=${back}`} className="sf-button">Sign up</Link>
      </div>
    );
  }

  return (
    <div className="sf-fg-actions">
      {isPending ? (
        <span className="sf-badge is-warn">Request pending</span>
      ) : isActiveMember ? (
        confirming ? (
          <>
            <span className="sf-small">Leave {groupName}?</span>
            <button type="button" className="sf-button sf-button--primary" disabled={busy} onClick={() => run(() => leave(focusGroupId))}>
              {busy ? 'Leaving…' : 'Yes, leave'}
            </button>
            <button type="button" className="sf-button" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
          </>
        ) : (
          <>
            <span className="sf-badge is-good">You are a member</span>
            <button type="button" className="sf-button" onClick={() => setConfirming(true)}>Leave group</button>
          </>
        )
      ) : (
        <button type="button" className="sf-button sf-button--primary" disabled={busy} aria-label={`Join ${groupName}`} onClick={() => run(() => join(focusGroupId))}>
          {busy ? 'Joining…' : 'Join group'}
        </button>
      )}
      {error && <p className="sf-notice is-error" role="alert">{error}</p>}
    </div>
  );
}
