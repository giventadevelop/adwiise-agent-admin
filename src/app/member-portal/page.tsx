import type { Metadata } from 'next';
import Link from 'next/link';
import MembersOnly from '@/components/membership/MembersOnly';

export const metadata: Metadata = {
  title: 'Members',
  description: 'Members area: your membership and member-only content.',
};

export const dynamic = 'force-dynamic';

export default function MemberPortalPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 pb-8 pt-28">
      <h1 className="mb-6 text-center font-heading text-3xl font-semibold text-foreground">Members</h1>
      <MembersOnly>
        {(status) => (
          <div className="space-y-4 rounded-xl border border-green-200 bg-green-50 p-6">
            <p className="text-gray-800">
              Welcome back. Your <strong>{status.planName || 'membership'}</strong> is{' '}
              {status.status === 'PAST_DUE' ? 'waiting for a payment update' : 'active'}
              {status.currentPeriodEnd
                ? status.cancelAtPeriodEnd
                  ? ` until ${status.currentPeriodEnd}.`
                  : ` and renews on ${status.currentPeriodEnd}.`
                : '.'}
            </p>
            <Link
              href="/membership/manage"
              className="inline-flex h-12 items-center rounded-xl bg-green-100 px-6 font-semibold text-green-800 hover:bg-green-200"
            >
              Manage membership
            </Link>
          </div>
        )}
      </MembersOnly>
    </div>
  );
}
