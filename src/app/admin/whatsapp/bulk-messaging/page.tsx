import { Suspense } from 'react';
import Link from 'next/link';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import {
  AdminViewSectionCard,
  AdminViewStatTile,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';
import BulkMessagingFlow from './BulkMessagingFlow';

export default async function BulkMessagingPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <AdminNavigation contextLine="Send WhatsApp bulk messages to recipients for this tenant." />
      <AdminBreadcrumb
        accent="emerald-teal"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'WhatsApp Dashboard', href: '/admin/whatsapp/dashboard', tone: 'emerald' },
          { label: 'Bulk Messaging', tone: 'teal' },
        ]}
      />
      <AdminPageHero
        tone="emerald-teal"
        badges={[
          { label: 'WhatsApp', tone: 'emerald', uppercase: true },
          { label: 'Bulk campaigns', tone: 'teal' },
        ]}
        title="WhatsApp Bulk Messaging"
        description="Send WhatsApp messages to multiple recipients with template support and campaign tracking."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <AdminBackButton href="/admin/whatsapp/dashboard" label="Dashboard" />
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
            <Link
              href="/admin/whatsapp/send"
              className="flex-shrink-0 h-14 rounded-xl bg-emerald-100 hover:bg-emerald-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-5"
              title="Quick Send"
              aria-label="Quick Send"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-emerald-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-emerald-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </div>
              <span className="font-semibold text-emerald-800">Send</span>
            </Link>
          </div>
        }
      />

      {/* Quick Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <AdminViewStatTile
          label="Messages Sent Today"
          value="0"
          tone="bg-emerald-50 border-emerald-300 text-emerald-950"
        />
        <AdminViewStatTile
          label="Delivery Rate"
          value="--"
          tone="bg-sky-50 border-sky-300 text-sky-950"
        />
        <AdminViewStatTile
          label="Active Recipients"
          value="0"
          tone="bg-violet-50 border-violet-300 text-violet-950"
        />
        <AdminViewStatTile
          label="Campaigns This Month"
          value="0"
          tone="bg-indigo-50 border-indigo-300 text-indigo-950"
        />
      </div>

      {/* Bulk Messaging Flow */}
      <AdminViewSectionCard
        title="Bulk Messaging Workflow"
        subtitle="Select recipients, compose or pick a template, and launch your broadcast."
        tone={ADMIN_VIEW_TONES.teal}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        }
      >
        <Suspense
          fallback={
            <div className="p-4">
              <div className="animate-pulse">
                <div className="h-6 bg-gray-200 rounded w-1/4 mb-4"></div>
                <div className="space-y-4">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className="h-4 bg-gray-200 rounded"></div>
                  ))}
                </div>
              </div>
            </div>
          }
        >
          <BulkMessagingFlow />
        </Suspense>
      </AdminViewSectionCard>
    </div>
  );
}
