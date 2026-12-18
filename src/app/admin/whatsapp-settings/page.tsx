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
import WhatsAppSettingsFormSimple from './WhatsAppSettingsFormSimple';

export default async function WhatsAppSettingsPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Skip Navigation Link for Screen Readers */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 bg-blue-600 text-white px-4 py-2 rounded-md z-50"
      >
        Skip to main content
      </a>
      <AdminNavigation contextLine="WhatsApp integration credentials and templates for this tenant." />
      <AdminBreadcrumb
        accent="emerald-teal"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'WhatsApp Settings', tone: 'emerald' },
        ]}
      />
      <AdminPageHero
        tone="emerald-teal"
        badges={[
          { label: 'WhatsApp', tone: 'emerald', uppercase: true },
          { label: 'Integration settings', tone: 'sky' },
        ]}
        title="WhatsApp Settings"
        description="Configure WhatsApp integration credentials, templates, and delivery defaults for your organization."
        actions={
          <nav className="flex flex-wrap items-center gap-3" aria-label="WhatsApp actions">
            <AdminBackButton href="/admin" label="Back to Admin" />
            <Link
              href="/admin/whatsapp/bulk-messaging"
              className="flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-5"
              aria-describedby="send-messages-description"
              title="Send Messages"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-green-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <span className="font-semibold text-green-800">Send Messages</span>
            </Link>
            <span id="send-messages-description" className="sr-only">
              Navigate to bulk messaging interface to send WhatsApp messages
            </span>
            <Link
              href="/admin/whatsapp/dashboard"
              className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-5"
              aria-describedby="analytics-description"
              title="Analytics"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700">Analytics</span>
            </Link>
            <span id="analytics-description" className="sr-only">
              View WhatsApp messaging analytics and performance metrics
            </span>
          </nav>
        }
      />

      {/* Quick Stats */}
      <section aria-labelledby="stats-heading" className="mb-8">
        <h2 id="stats-heading" className="sr-only">WhatsApp Integration Statistics</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <AdminViewStatTile
            label="Integration Status"
            value="Not Configured"
            tone="bg-amber-50 border-amber-300 text-amber-950"
          />
          <AdminViewStatTile
            label="Templates"
            value="0"
            tone="bg-indigo-50 border-indigo-300 text-indigo-950"
          />
          <AdminViewStatTile
            label="Messages Sent"
            value="0"
            tone="bg-emerald-50 border-emerald-300 text-emerald-950"
          />
          <AdminViewStatTile
            label="Delivery Rate"
            value="--"
            tone="bg-sky-50 border-sky-300 text-sky-950"
          />
        </div>
      </section>

      {/* Settings Form */}
      <main id="main-content" aria-labelledby="settings-heading">
        <h2 id="settings-heading" className="sr-only">WhatsApp Integration Settings</h2>
        <AdminViewSectionCard
          title="Integration Configuration"
          subtitle="Credentials, sender ID, and webhook configuration for this tenant."
          tone={ADMIN_VIEW_TONES.teal}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          }
        >
          <Suspense
            fallback={
              <div className="p-4" role="status" aria-live="polite">
                <div className="animate-pulse">
                  <div className="h-6 bg-gray-200 rounded w-1/3 mb-4"></div>
                  <div className="space-y-4">
                    {[...Array(6)].map((_, i) => (
                      <div key={i} className="space-y-2">
                        <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                        <div className="h-10 bg-gray-200 rounded"></div>
                      </div>
                    ))}
                  </div>
                </div>
                <span className="sr-only">Loading WhatsApp settings form...</span>
              </div>
            }
          >
            <WhatsAppSettingsFormSimple />
          </Suspense>
        </AdminViewSectionCard>
      </main>
    </div>
  );
}
