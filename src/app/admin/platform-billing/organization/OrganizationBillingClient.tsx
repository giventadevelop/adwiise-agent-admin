'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import OrganizationBillingScopeCard from '@/app/admin/tenant-management/organizations/OrganizationBillingScopeCard';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import BillingPagination from '../BillingPagination';
import { billingStatusClass, billingStatusLabel, billingStatusMeaning } from '@/lib/platformBilling/statusLabel';
import {
  AdminViewField,
  AdminViewSectionCard,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';

const PAGE_SIZE = 20;

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export default function OrganizationBillingClient({
  organizationId,
  name,
  contactEmail,
  stripeCustomerId,
  subscriptionStatus,
  billingScope,
  monthlyFeeUsd,
  websites,
  page,
}: {
  organizationId: number;
  name: string;
  contactEmail: string;
  stripeCustomerId: string;
  subscriptionStatus: string;
  billingScope: 'ORGANIZATION' | 'PER_TENANT';
  monthlyFeeUsd: number;
  websites: string[];
  page: number;
}) {
  const router = useRouter();
  const safePage = Math.min(page, Math.max(0, Math.ceil(websites.length / PAGE_SIZE) - 1));
  const visible = websites.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  function goToPage(next: number) {
    router.push(`/admin/platform-billing/organization/${organizationId}?page=${next}`);
  }

  return (
    <div className="space-y-6">
      <AdminViewSectionCard
        title="Billing profile"
        subtitle={`${name} · organization ${organizationId}`}
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
            />
          </svg>
        }
      >
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <AdminViewField label="Billing scope">
            <span
              className={`inline-flex px-3 py-1 rounded-full text-sm font-semibold border ${
                billingScope === 'ORGANIZATION'
                  ? 'bg-indigo-100 text-indigo-800 border-indigo-300'
                  : 'bg-teal-100 text-teal-800 border-teal-300'
              }`}
            >
              {billingScope === 'ORGANIZATION' ? 'Organization' : 'Per website'}
            </span>
          </AdminViewField>
          <AdminViewField label="Monthly amount">
            {monthlyFeeUsd > 0 ? money.format(monthlyFeeUsd) : '—'}
          </AdminViewField>
          <AdminViewField label="Status">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold ${billingStatusClass(subscriptionStatus)}`}
              >
                {billingStatusLabel(subscriptionStatus)}
              </span>
              {billingStatusMeaning(subscriptionStatus) ? (
                <span className="text-sm font-normal text-slate-600">
                  {billingStatusMeaning(subscriptionStatus)}
                </span>
              ) : null}
            </div>
          </AdminViewField>
          <AdminViewField label="Stripe customer">
            <span className="font-mono text-sm">{stripeCustomerId || '—'}</span>
          </AdminViewField>
          <AdminViewField label="Contact email" wide>
            {contactEmail || '—'}
          </AdminViewField>
        </dl>
      </AdminViewSectionCard>

      <AdminViewSectionCard
        title="Billing scope controls"
        subtitle="Switch organization vs per-website charging and monthly fee"
        tone={ADMIN_VIEW_TONES.amber}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        }
      >
        <OrganizationBillingScopeCard
          organizationId={organizationId}
          homeTenantId={websites[0] || ''}
          initialScope={billingScope}
          initialAmount={monthlyFeeUsd}
        />
      </AdminViewSectionCard>

      <div id="billing-websites" className="scroll-mt-24">
        <AdminViewSectionCard
          title="Websites"
          subtitle="Tenant IDs linked to this organization — open each site’s charge switch"
          tone={ADMIN_VIEW_TONES.teal}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4"
              />
            </svg>
          }
        >
          {visible.length === 0 ? (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
              <span className="text-sm font-medium text-orange-700">
                No websites are linked to this organization.
              </span>
            </div>
          ) : (
            <AdminMobileCardList className="mb-4">
              {visible.map((tenantId) => (
                <article
                  key={tenantId}
                  className="rounded-xl border-2 border-teal-200 bg-white shadow-sm p-4 transition-colors duration-150 hover:bg-teal-50/40"
                >
                  <p className="text-sm font-semibold font-mono text-slate-900 break-all mb-3">{tenantId}</p>
                  <Link
                    href={`/admin/platform-billing/${encodeURIComponent(tenantId)}`}
                    className="inline-flex min-h-[44px] h-12 sm:h-14 items-center gap-3 rounded-xl bg-indigo-100 hover:bg-indigo-200 px-4 sm:px-6 font-semibold text-indigo-700 transition-all duration-300 hover:scale-105 cursor-pointer"
                    title={`Open billing for ${tenantId}`}
                    aria-label={`Open billing for ${tenantId}`}
                  >
                    Open charge switch
                  </Link>
                </article>
              ))}
            </AdminMobileCardList>
          )}
          <div className="hidden md:block overflow-x-auto rounded-xl border-2 border-slate-300 shadow-sm">
            <table className="min-w-full border-collapse">
              <thead className="bg-teal-50/90">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-teal-950 border border-teal-200">
                    Tenant ID
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-teal-950 border border-teal-200">
                    Billing
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white">
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="px-4 py-8 text-center text-sm text-slate-600 border border-slate-200 bg-slate-50">
                      No websites are linked to this organization.
                    </td>
                  </tr>
                ) : (
                  visible.map((tenantId, index) => (
                    <tr
                      key={tenantId}
                      className={`transition-colors duration-150 hover:bg-teal-50/50 ${
                        index % 2 === 0 ? 'bg-white' : 'bg-slate-50/80'
                      }`}
                    >
                      <td className="px-4 py-3 text-sm font-semibold font-mono text-slate-900 break-all border border-slate-200">
                        {tenantId}
                      </td>
                      <td className="px-4 py-3 text-sm border border-slate-200">
                        <Link
                          href={`/admin/platform-billing/${encodeURIComponent(tenantId)}`}
                          className="inline-flex h-11 items-center gap-2 rounded-xl bg-indigo-100 hover:bg-indigo-200 px-4 font-semibold text-indigo-700 transition-all duration-300 hover:scale-105 cursor-pointer"
                          title={`Open billing for ${tenantId}`}
                          aria-label={`Open billing for ${tenantId}`}
                        >
                          Open charge switch
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <BillingPagination
            page={safePage}
            totalCount={websites.length}
            pageSize={PAGE_SIZE}
            itemLabel="websites"
            onPage={goToPage}
          />
        </AdminViewSectionCard>
      </div>
    </div>
  );
}
