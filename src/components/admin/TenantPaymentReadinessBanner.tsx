'use client';

import Link from 'next/link';
import type { TenantPaymentReadiness } from '@/lib/payments/tenantPaymentReadiness';

export default function TenantPaymentReadinessBanner({
  readiness,
  hardBlock = false,
}: {
  readiness: TenantPaymentReadiness | null | undefined;
  /** When true, emphasize that sales/checkout are blocked until fixed. */
  hardBlock?: boolean;
}) {
  if (!readiness || readiness.ready) return null;

  return (
    <div
      className={`rounded-xl border-2 p-4 mb-4 ${
        hardBlock
          ? 'bg-red-50 border-red-300'
          : 'bg-amber-50 border-amber-300'
      }`}
      role="alert"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h3
            className={`text-sm font-semibold ${
              hardBlock ? 'text-red-900' : 'text-amber-900'
            }`}
          >
            {hardBlock
              ? 'Ticket sales blocked — payment provider incomplete'
              : 'Payment provider not ready for ticketing'}
          </h3>
          <p className={`text-sm mt-1 ${hardBlock ? 'text-red-800' : 'text-amber-800'}`}>
            {readiness.message}
          </p>
          <p className={`text-xs mt-2 ${hardBlock ? 'text-red-700' : 'text-amber-700'}`}>
            Required for tenant <span className="font-mono font-semibold">{readiness.tenantId}</span>:
            active Stripe row, Payment Method Domain ID (<span className="font-mono">pmd_…</span>), and
            webhook secret.
          </p>
        </div>
        <Link
          href={readiness.setupPath}
          className="flex-shrink-0 h-12 rounded-xl bg-blue-100 hover:bg-blue-200 px-5 font-semibold text-blue-700 inline-flex items-center justify-center transition-all duration-300 hover:scale-105"
          title="Configure payments"
          aria-label="Configure payments"
        >
          Configure payments
        </Link>
      </div>
    </div>
  );
}
