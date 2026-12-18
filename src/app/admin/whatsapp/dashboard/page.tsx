import { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import {
  AdminViewSectionCard,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';
import WhatsAppDashboard from './WhatsAppDashboard';

export const metadata: Metadata = {
  title: 'WhatsApp Dashboard | Admin',
  description: 'Monitor WhatsApp messaging analytics and performance',
};

export default function WhatsAppDashboardPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <AdminNavigation contextLine="WhatsApp messaging analytics and delivery metrics for this tenant." />
      <AdminBreadcrumb
        accent="emerald-teal"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'WhatsApp Dashboard', tone: 'emerald' },
        ]}
      />
      <AdminPageHero
        tone="emerald-teal"
        badges={[
          { label: 'WhatsApp', tone: 'emerald', uppercase: true },
          { label: 'Analytics', tone: 'teal' },
        ]}
        title="WhatsApp Dashboard"
        description="Monitor your WhatsApp messaging analytics, delivery rates, and performance metrics."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <AdminBackButton href="/admin" label="Back to Admin" />
            <Link
              href="/admin/whatsapp/send"
              className="flex-shrink-0 h-14 rounded-xl bg-emerald-100 hover:bg-emerald-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-5"
              title="Send WhatsApp"
              aria-label="Send WhatsApp"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-emerald-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-emerald-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </div>
              <span className="font-semibold text-emerald-800">Send</span>
            </Link>
            <Link
              href="/admin/whatsapp/bulk-messaging"
              className="flex-shrink-0 h-14 rounded-xl bg-teal-100 hover:bg-teal-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-5"
              title="Bulk Messaging"
              aria-label="Bulk Messaging"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-teal-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-teal-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <span className="font-semibold text-teal-800">Bulk Messaging</span>
            </Link>
            <Link
              href="/admin/whatsapp-settings"
              className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-5"
              title="WhatsApp Settings"
              aria-label="WhatsApp Settings"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700">Settings</span>
            </Link>
          </div>
        }
      />

      <AdminViewSectionCard
        title="Analytics & Performance"
        subtitle="Delivery metrics, throughput, and campaign status."
        tone={ADMIN_VIEW_TONES.emerald}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
        }
      >
        <Suspense
          fallback={
            <div className="flex items-center justify-center py-12">
              <svg className="animate-spin h-8 w-8 text-emerald-600" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <span className="ml-3 text-gray-600">Loading dashboard...</span>
            </div>
          }
        >
          <WhatsAppDashboard />
        </Suspense>
      </AdminViewSectionCard>
    </div>
  );
}
