import Link from 'next/link';
import type { ReactNode } from 'react';
import { getMembershipStatus, type MembershipStatus } from '@/lib/membership/membershipBillingServer';

/**
 * Shows children only to members of this tenant (ACTIVE, TRIAL or PAST_DUE membership).
 * Signed-out visitors are sent to sign in and back; signed-in non-members are sent to the plans.
 * Members are already signed in with Clerk, so there is no second login.
 */
export default async function MembersOnly({
  children,
  returnPath = '/member-portal',
}: {
  children: ReactNode | ((status: MembershipStatus) => ReactNode);
  returnPath?: string;
}) {
  const status = await getMembershipStatus();

  if (!status.signedIn) {
    return (
      <div className="rounded-xl border border-blue-200 bg-blue-50 p-6 text-center">
        <p className="mb-4 text-gray-800">Please sign in to see the members area.</p>
        <Link
          href={`/sign-in?redirect_url=${encodeURIComponent(returnPath)}`}
          className="inline-flex h-12 items-center rounded-xl bg-blue-100 px-6 font-semibold text-blue-700 hover:bg-blue-200"
        >
          Sign in
        </Link>
      </div>
    );
  }

  if (!status.member) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center">
        <p className="mb-4 text-gray-800">This area is for members. Choose a membership plan to join.</p>
        <Link
          href="/membership/plans"
          className="inline-flex h-12 items-center rounded-xl bg-amber-100 px-6 font-semibold text-amber-800 hover:bg-amber-200"
        >
          See membership plans
        </Link>
      </div>
    );
  }

  return <>{typeof children === 'function' ? children(status) : children}</>;
}
