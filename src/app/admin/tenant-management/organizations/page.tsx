import { Suspense } from 'react';
import Link from 'next/link';
import TenantOrganizationList from '@/app/admin/tenant-management/components/TenantOrganizationList';
import AdminNavigation from '@/components/AdminNavigation';
import SatelliteDomainsGuidance from '@/components/admin/SatelliteDomainsGuidance';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import { adminPageTopStyle } from '@/lib/admin/adminPageLayout';

export default async function TenantOrganizationsPage() {
  return (
    <div className="w-full overflow-x-hidden box-border" style={adminPageTopStyle}>
      {/* Navigation Section - Full Width, Separate Responsive Container */}
      <div className="w-full px-2 sm:px-3 md:px-4 lg:px-6 xl:px-8 mb-6 sm:mb-8">
        <AdminNavigation showTenantBanner={false} />
      </div>

      {/* Main Content Section - Constrained Width */}
      <div className="w-full max-w-[var(--sf-max-width)] mx-auto px-[var(--sf-page-inline)] pb-8 space-y-6">
        <AdminBreadcrumb
          accent="indigo-teal"
          className="mb-0"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            { label: 'Organizations', tone: 'teal' },
          ]}
        />

        <AdminPageHero
          tone="indigo-teal"
          className="mb-0"
          badges={[
            { label: 'Tenant management', tone: 'indigo', uppercase: true },
            { label: 'Directory', tone: 'sky' },
          ]}
          title="Tenant Organizations"
          titleAddon={<SatelliteDomainsGuidance showHelp showBanner={false} />}
          description="Manage company organization records (contact and address). Website Tenant IDs and hostnames are provisioned from Onboarding."
          actions={
            <>
              <Link
                href="/admin/tenant-management/organizations/search"
                className="inline-flex flex-shrink-0 h-14 rounded-xl bg-cyan-100 hover:bg-cyan-200 items-center justify-center gap-3 transition-all duration-300 motion-safe:hover:scale-105 px-6 cursor-pointer"
                title="Search organizations"
                aria-label="Search organizations"
              >
                <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-cyan-200 flex items-center justify-center">
                  <svg className="w-6 h-6 text-cyan-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <span className="font-semibold text-cyan-800">Search organizations</span>
              </Link>
              <Link
                href="/admin/tenant-management/organizations/new"
                className="inline-flex flex-shrink-0 h-14 rounded-xl bg-indigo-100 hover:bg-indigo-200 items-center justify-center gap-3 transition-all duration-300 motion-safe:hover:scale-105 px-6 cursor-pointer"
                title="Create New Organization"
                aria-label="Create New Organization"
              >
                <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-indigo-200 flex items-center justify-center">
                  <svg className="w-6 h-6 text-indigo-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <span className="font-semibold text-indigo-800">New Organization</span>
              </Link>
            </>
          }
        />

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
          <AdminViewSectionCard
            title="Create a website Tenant ID"
            subtitle="Primary provisioning path via Onboarding"
            tone={ADMIN_VIEW_TONES.emerald}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            }
          >
            <p className="text-sm text-emerald-900 leading-relaxed">
              After the company Organization exists here, go to Onboarding to create the site
              Tenant ID, associate the hostname/domain, branding, and portfolio membership.
              Do not expect those fields on Create Organization.
            </p>
            <Link
              href="/admin/onboarding-requests/new"
              className="inline-flex flex-shrink-0 h-14 rounded-xl bg-emerald-100 hover:bg-emerald-200 items-center justify-center gap-3 transition-all duration-300 motion-safe:hover:scale-105 px-6 cursor-pointer"
              title="Add onboarding request — create Tenant ID"
              aria-label="Add onboarding request — create Tenant ID"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-emerald-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-emerald-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </div>
              <span className="font-semibold text-emerald-800">
                Onboarding → Add Request (new Tenant ID)
              </span>
            </Link>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Satellite domains & guidance"
            subtitle="Quick notes on multi-domain organization setup"
            tone={ADMIN_VIEW_TONES.sky}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          >
            <SatelliteDomainsGuidance showHelp={false} showBanner context="organizations" />
          </AdminViewSectionCard>
        </div>

        <AdminViewSectionCard
          title="All organizations"
          subtitle="Browse, view, edit, or manage tenant IDs for every organization"
          tone={ADMIN_VIEW_TONES.indigo}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          }
        >
          <Suspense fallback={<div className="py-10 text-center text-sm text-slate-600">Loading organizations...</div>}>
            <TenantOrganizationList />
          </Suspense>
        </AdminViewSectionCard>
      </div>
    </div>
  );
}
