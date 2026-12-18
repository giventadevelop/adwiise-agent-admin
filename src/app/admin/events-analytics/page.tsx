import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import Link from 'next/link';
import {
  FaChartLine,
  FaUsers,
  FaCalendarAlt,
  FaPlus,
  FaEye,
  FaCog,
  FaDownload,
  FaFilter
} from 'react-icons/fa';
import AdminNavigation from '@/components/AdminNavigation';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';
import {
  AdminViewSectionCard,
  AdminViewStatTile,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';

function LoadingSkeleton() {
  return (
    <AdminPageShell maxWidth="7xl">
      <div className="animate-pulse">
        <div className="h-8 bg-gray-200 rounded w-1/3 mb-6"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-white rounded-lg shadow p-6">
              <div className="h-4 bg-gray-200 rounded w-1/2 mb-4"></div>
              <div className="h-8 bg-gray-200 rounded w-3/4"></div>
            </div>
          ))}
        </div>
      </div>
    </AdminPageShell>
  );
}

export default async function AdminEventsPage() {
  const { userId } = await auth();

  if (!userId) {
    notFound();
  }

  return (
    <Suspense fallback={<LoadingSkeleton />}>
      <AdminEventsContent />
    </Suspense>
  );
}

function AdminEventsContent() {
  const eventManagementFeatures = [
    {
      title: 'Event Analytics Dashboard',
      description: 'View comprehensive analytics, registration trends, and guest statistics for all events.',
      href: '/admin/events/dashboard',
      icon: FaChartLine,
      color: 'teal',
      features: ['Registration trends', 'Capacity utilization', 'Guest analytics', 'Special requirements summary']
    },
    {
      title: 'Registration Management',
      description: 'Manage all event registrations, view attendee details, and export data.',
      href: '/admin/events/registrations',
      icon: FaUsers,
      color: 'indigo',
      features: ['View all registrations', 'Search and filter', 'Export to CSV', 'Manage attendee status']
    },
    {
      title: 'Event Management',
      description: 'Create, edit, and manage events. View all events in the system.',
      href: '/admin',
      icon: FaCalendarAlt,
      color: 'green',
      features: ['Create new events', 'Edit existing events', 'Cancel events', 'Event listings']
    },
    {
      title: 'Create New Event',
      description: 'Quick access to create a new event with all necessary details.',
      href: '/admin/events/new',
      icon: FaPlus,
      color: 'blue',
      features: ['Event details', 'Pricing setup', 'Capacity management', 'Registration settings']
    },
    {
      title: 'Event Settings',
      description: 'Configure global event settings and preferences.',
      href: '/admin/events/settings',
      icon: FaCog,
      color: 'amber',
      features: ['Default settings', 'Email templates', 'Registration rules', 'System preferences']
    },
    {
      title: 'Reports & Exports',
      description: 'Generate detailed reports and export data for analysis.',
      href: '/admin/events/reports',
      icon: FaDownload,
      color: 'purple',
      features: ['Custom reports', 'Data exports', 'Analytics reports', 'Registration summaries']
    }
  ];

  const getColorClasses = (color: string) => {
    const colorMap = {
      teal: 'bg-teal-50 border-teal-200 text-teal-700 hover:bg-teal-100',
      indigo: 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100',
      green: 'bg-green-50 border-green-200 text-green-700 hover:bg-green-100',
      blue: 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100',
      amber: 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100',
      purple: 'bg-purple-50 border-purple-200 text-purple-700 hover:bg-purple-100'
    };
    return colorMap[color as keyof typeof colorMap] || colorMap.amber;
  };

  const getIconColorClasses = (color: string) => {
    const colorMap = {
      teal: 'text-teal-600',
      indigo: 'text-indigo-600',
      green: 'text-green-600',
      blue: 'text-blue-600',
      amber: 'text-amber-600',
      purple: 'text-purple-600'
    };
    return colorMap[color as keyof typeof colorMap] || colorMap.amber;
  };

  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <AdminNavigation
        currentPage="events"
        contextLine="Event analytics overview for this tenant."
      />

      <AdminBreadcrumb
        accent="indigo-teal"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Event Analytics', tone: 'teal' },
        ]}
      />

      <AdminPageHero
        tone="indigo-teal"
        className="mb-0"
        badges={[
          { label: 'Analytics', tone: 'indigo', uppercase: true },
          { label: 'Events Overview', tone: 'teal' },
        ]}
        title="Event Analytics"
        description="View comprehensive analytics, reports, and insights for all events."
        actions={
          <>
            <AdminLabeledIconButton label="Create New Event" intent="create" href="/admin/events/new" />
            <AdminLabeledIconButton label="View Analytics" intent="teal" href="/admin/events/dashboard" />
          </>
        }
      />

      {/* Quick Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminViewStatTile
          label="Total Events"
          value="-"
          hint="All configured events"
          tone="bg-blue-50 border-blue-300 text-blue-950"
        />
        <AdminViewStatTile
          label="Total Registrations"
          value="-"
          hint="Across all events"
          tone="bg-emerald-50 border-emerald-300 text-emerald-950"
        />
        <AdminViewStatTile
          label="Active Events"
          value="-"
          hint="Currently open events"
          tone="bg-amber-50 border-amber-300 text-amber-950"
        />
        <AdminViewStatTile
          label="Reports Generated"
          value="-"
          hint="Exported summaries"
          tone="bg-violet-50 border-violet-300 text-violet-950"
        />
      </div>

      {/* Event Management Features */}
      <AdminViewSectionCard
        title="Analytics & Management Modules"
        subtitle="Explore dashboards, registrations, settings, and exports"
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {eventManagementFeatures.map((feature, index) => {
            const IconComponent = feature.icon;
            return (
              <Link
                key={index}
                href={feature.href}
                className={`block p-6 rounded-xl border-2 transition-all duration-200 hover:shadow-md ${getColorClasses(feature.color)}`}
              >
                <div className="flex items-start">
                  <div className="flex-shrink-0">
                    <IconComponent className={`h-8 w-8 ${getIconColorClasses(feature.color)}`} />
                  </div>
                  <div className="ml-4 flex-1">
                    <h3 className="text-lg font-semibold mb-2">{feature.title}</h3>
                    <p className="text-sm mb-4 opacity-80">{feature.description}</p>
                    <ul className="text-xs space-y-1">
                      {feature.features.map((item, idx) => (
                        <li key={idx} className="flex items-center">
                          <span className="w-1 h-1 bg-current rounded-full mr-2"></span>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </AdminViewSectionCard>

      {/* Quick Actions */}
      <AdminViewSectionCard
        title="Quick Actions"
        subtitle="Common shortcuts for managing events and reports"
        tone={ADMIN_VIEW_TONES.teal}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        }
      >
        <div className="flex flex-wrap gap-3">
          <AdminLabeledIconButton label="Create New Event" intent="create" href="/admin/events/new" />
          <AdminLabeledIconButton label="View Analytics" intent="teal" href="/admin/events/dashboard" />
          <AdminLabeledIconButton label="Manage Registrations" intent="indigo" href="/admin/events/registrations" />
          <AdminLabeledIconButton label="Export Data" intent="save" href="/admin/events/registrations?export=true" />
        </div>
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
