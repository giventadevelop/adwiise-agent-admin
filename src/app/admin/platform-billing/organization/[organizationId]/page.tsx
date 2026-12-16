import Link from 'next/link';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminRecordMissing from '@/components/admin/AdminRecordMissing';
import { assertPlatformSuperAdmin } from '@/app/admin/adminAccessServer';
import { fetchTenantOrganization } from '@/app/admin/tenant-management/organizations/ApiServerActions';
import { attachWebsiteTenantIds } from '@/app/admin/tenant-management/organizations/websiteTenantIdsServer';
import OrganizationBillingClient from '../OrganizationBillingClient';
import { AdminViewStatTile } from '@/components/admin/AdminViewSectionCard';
import { billingStatusLabel } from '@/lib/platformBilling/statusLabel';

export const dynamic = 'force-dynamic';

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export default async function OrganizationBillingPage({
  params,
  searchParams,
}: {
  params: Promise<{ organizationId: string }> | { organizationId: string };
  searchParams?: Promise<{ page?: string }> | { page?: string };
}) {
  await assertPlatformSuperAdmin();
  const resolved = await Promise.resolve(params);
  const query = await Promise.resolve(searchParams ?? {});
  const organizationId = Number(resolved.organizationId);
  const organization = Number.isFinite(organizationId)
    ? await fetchTenantOrganization(organizationId).catch(() => null)
    : null;
  if (!organization || organization.id == null) {
    return (
      <AdminRecordMissing
        title="This organization is no longer available"
        message="The billing link is out of date, or this organization was removed."
        backHref="/admin/platform-billing"
        backLabel="Back to Platform Billing"
      />
    );
  }
  const [withWebsites] = await attachWebsiteTenantIds([organization]);
  const monthlyFee = withWebsites.monthlyFeeUsd != null ? Number(withWebsites.monthlyFeeUsd) : 0;
  const monthlyEnabled = Number.isFinite(monthlyFee) && monthlyFee > 0;
  const scope = withWebsites.billingScope === 'ORGANIZATION' || monthlyEnabled ? 'ORGANIZATION' : 'PER_TENANT';
  const page = Number(query.page || 0);
  const websites = withWebsites.websiteTenantIds || [];
  const name = withWebsites.organizationName || `Organization ${organization.id}`;
  const subscriptionStatus = withWebsites.subscriptionStatus || '';

  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <nav className="flex" aria-label="Breadcrumb">
        <ol className="inline-flex items-center flex-wrap gap-y-1 space-x-1 md:space-x-3">
          <li className="inline-flex items-center">
            <Link
              href="/admin"
              className="inline-flex items-center text-sm font-medium text-slate-700 hover:text-blue-600 cursor-pointer transition-colors duration-200"
            >
              Admin Dashboard
            </Link>
          </li>
          <li>
            <div className="flex items-center">
              <svg className="w-5 h-5 text-slate-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              <Link
                href="/admin/platform-billing"
                className="ml-1 text-sm font-medium text-slate-700 hover:text-blue-600 md:ml-2 cursor-pointer transition-colors duration-200"
              >
                Platform Billing
              </Link>
            </div>
          </li>
          <li aria-current="page">
            <div className="flex items-center">
              <svg className="w-5 h-5 text-slate-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              <span className="ml-1 text-sm font-medium text-slate-500 md:ml-2 truncate max-w-[12rem] sm:max-w-none">
                {name}
              </span>
            </div>
          </li>
        </ol>
      </nav>

      <header className="rounded-3xl border-2 border-teal-200 bg-gradient-to-br from-teal-50 via-white to-indigo-50 p-5 sm:p-7 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-100 text-teal-900 border border-teal-300 px-3 py-1 text-xs font-bold uppercase tracking-wide">
                Organization billing
              </span>
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold border ${
                  scope === 'ORGANIZATION'
                    ? 'bg-indigo-100 text-indigo-900 border-indigo-300'
                    : 'bg-sky-100 text-sky-900 border-sky-300'
                }`}
              >
                {scope === 'ORGANIZATION' ? 'Organization scope' : 'Per website'}
              </span>
              <span className="inline-flex items-center font-mono text-xs font-semibold text-teal-950 bg-teal-100 border border-teal-300 rounded-lg px-2.5 py-1">
                DB #{organization.id}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight">{name}</h1>
            <p className="mt-2 text-sm text-slate-600 max-w-3xl">
              Platform subscription, billing scope, and linked website tenant IDs for this organization.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 flex-shrink-0">
            <AdminBackButton href="/admin/platform-billing" label="Back to Platform Billing" />
            <Link
              href={`/admin/tenant-management/organizations/${organization.id}`}
              className="flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 cursor-pointer"
              title="View Organization"
              aria-label="View Organization"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                  />
                </svg>
              </div>
              <span className="font-semibold text-green-700">View Organization</span>
            </Link>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <AdminViewStatTile
          label="Billing scope"
          value={scope === 'ORGANIZATION' ? 'Organization' : 'Per website'}
          hint="How charges are applied"
          tone={
            scope === 'ORGANIZATION'
              ? 'bg-indigo-50 border-indigo-300 text-indigo-950'
              : 'bg-sky-50 border-sky-300 text-sky-950'
          }
        />
        <AdminViewStatTile
          label="Monthly amount"
          value={monthlyEnabled ? money.format(monthlyFee) : '—'}
          hint={monthlyEnabled ? 'Organization monthly fee' : 'No org monthly fee set'}
          tone="bg-emerald-50 border-emerald-300 text-emerald-950"
        />
        <AdminViewStatTile
          label="Subscription"
          value={billingStatusLabel(subscriptionStatus) || 'Unknown'}
          hint="Stripe / platform status"
          tone="bg-amber-50 border-amber-300 text-amber-950"
        />
        <AdminViewStatTile
          label="Websites"
          value={String(websites.length)}
          hint={websites.length === 0 ? 'No tenant IDs linked' : 'Linked tenant IDs'}
          href="#billing-websites"
          tone={
            websites.length === 0
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : 'bg-teal-50 border-teal-300 text-teal-950'
          }
        />
      </div>

      <OrganizationBillingClient
        organizationId={organization.id}
        name={name}
        contactEmail={withWebsites.contactEmail || ''}
        stripeCustomerId={withWebsites.stripeCustomerId || ''}
        subscriptionStatus={subscriptionStatus}
        billingScope={scope}
        monthlyFeeUsd={monthlyEnabled ? monthlyFee : 0}
        websites={websites}
        page={Number.isFinite(page) && page >= 0 ? page : 0}
      />
    </AdminPageShell>
  );
}
