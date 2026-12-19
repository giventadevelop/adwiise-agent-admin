'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { FaCog, FaCode, FaImage } from 'react-icons/fa';
import { TenantSettingsDTO, TenantOrganizationDTO } from '@/app/admin/tenant-management/types';
import TenantDefaultHeroView from '@/app/admin/tenant-management/components/TenantDefaultHeroView';
import TenantSubscriptionPanel from '@/app/admin/tenant-management/components/TenantSubscriptionPanel';
import { tenantSettingsTabQuery, type TenantSettingsTab } from '@/lib/tenantSettingsTabs';
import { SocialUrlList } from '@/app/admin/tenant-management/components/SocialUrlFields';
import { formatOrganizationAddress } from '@/lib/formatOrganizationAddress';
import { siteTypeOptionsWithCurrent, useRetailerTypeOptions } from '@/lib/onboarding/useRetailerTypeOptions';
import {
  AdminViewSectionCard,
  AdminViewSubsection,
  AdminViewField,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';
import { AdminImageCardMeta } from '@/components/admin/AdminImagePreviewCard';

const sectionIconClass = 'w-6 h-6';

function CogIcon() {
  return (
    <svg className={sectionIconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
      />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );
}

const REGISTRAR_NOTES_PROMPT =
  'Paste the registrar name, the domain, the name servers, and any URL-forwarding notes. You can update this later on the request.';

const FLAG_CARD_TONES = [
  'border-fuchsia-200 bg-fuchsia-50/70',
  'border-violet-200 bg-violet-50/70',
  'border-sky-200 bg-sky-50/70',
  'border-teal-200 bg-teal-50/70',
  'border-amber-200 bg-amber-50/70',
  'border-indigo-200 bg-indigo-50/70',
  'border-rose-200 bg-rose-50/70',
  'border-cyan-200 bg-cyan-50/70',
  'border-emerald-200 bg-emerald-50/70',
  'border-orange-200 bg-orange-50/70',
] as const;

function VisibilityFlagCard({
  label,
  value,
  toneIndex = 0,
  yesLabel = 'Visible',
  noLabel = 'Hidden',
}: {
  label: string;
  value?: boolean | null;
  toneIndex?: number;
  yesLabel?: string;
  noLabel?: string;
}) {
  const on = !!value;
  const tone = FLAG_CARD_TONES[toneIndex % FLAG_CARD_TONES.length];
  return (
    <div
      className={`rounded-xl border-2 p-3.5 shadow-sm min-w-0 transition-shadow duration-200 motion-safe:hover:shadow-md ${tone} ${
        on ? 'ring-1 ring-emerald-300/60' : 'opacity-95'
      }`}
      title={`${label}: ${on ? yesLabel : noLabel}`}
    >
      <p className="text-xs font-bold uppercase tracking-wide text-slate-900 mb-2 leading-snug">
        {label}
      </p>
      <BoolBadge value={value} yesLabel={yesLabel} noLabel={noLabel} />
    </div>
  );
}

function BoolBadge({ value, yesLabel = 'Enabled', noLabel = 'Disabled' }: { value?: boolean | null; yesLabel?: string; noLabel?: string }) {
  const on = !!value;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
        on ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
      }`}
    >
      <svg className={`w-5 h-5 mr-1 ${on ? 'text-green-600' : 'text-red-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d={on ? 'M5 13l4 4L19 7' : 'M6 18L18 6M6 6l12 12'}
        />
      </svg>
      {on ? yesLabel : noLabel}
    </span>
  );
}

function textOrNotSet(value?: string | number | null) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return <span className="text-gray-500">Not set</span>;
  }
  return String(value);
}

function secretSetBadge(set?: boolean | string | null) {
  const isSet = typeof set === 'string' ? set.trim().length > 0 : !!set;
  return isSet ? (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
      Set
    </span>
  ) : (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
      Not set
    </span>
  );
}

function maskSid(sid?: string | null) {
  const s = (sid || '').trim();
  if (!s) return <span className="text-gray-500">Not set</span>;
  if (s.length <= 8) return '••••••••';
  return `${s.slice(0, 4)}…${s.slice(-4)}`;
}

const HEADER_MENU_VIEW_FIELDS: { key: keyof TenantSettingsDTO; label: string }[] = [
  { key: 'showHeaderHome', label: 'Home' },
  { key: 'showHeaderAbout', label: 'About' },
  { key: 'showHeaderEvents', label: 'Events' },
  { key: 'showHeaderFeatures', label: 'Features' },
  { key: 'showHeaderCalendar', label: 'Calendar' },
  { key: 'showHeaderGallery', label: 'Gallery' },
  { key: 'showHeaderContact', label: 'Contact' },
  { key: 'showHeaderNews', label: 'News' },
  { key: 'showHeaderDownloads', label: 'Downloads' },
  { key: 'showHeaderServices', label: 'Services' },
  { key: 'showHeaderAchievements', label: 'Achievements' },
  { key: 'showHeaderAffiliations', label: 'Affiliations' },
  { key: 'showHeaderAssociateOrBusinessPartners', label: 'Associates or Business Partners' },
  { key: 'showHeaderClientTestimonials', label: 'Client Testimonials' },
  { key: 'showHeaderProjects', label: 'Projects' },
  { key: 'showHeaderFamily', label: 'Family' },
  { key: 'showHeaderBooking', label: 'Book' },
  { key: 'showHeaderTournament', label: 'Tournament' },
  { key: 'showHeaderLeagues', label: 'Leagues' },
  { key: 'showNewsAdvertisements', label: 'News advertisements' },
  { key: 'showHeaderLinks', label: 'Links' },
];

const PROFILE_SECTION_VIEW_FIELDS: { key: keyof TenantSettingsDTO; label: string }[] = [
  { key: 'showPublicProfileHeroSection', label: 'Profile Hero Section' },
  { key: 'showProfileWritingsSection', label: 'Writings Section' },
  { key: 'showProfileAchievementsSection', label: 'Achievements Section' },
  { key: 'showProfileAffiliationsSection', label: 'Affiliations Section' },
  { key: 'showProfileMediaDownloadsSection', label: 'Media Downloads Section' },
  { key: 'showProfileContactSection', label: 'Profile Contact Section' },
  { key: 'showProfileProjectsSection', label: 'Profile Projects Section' },
  { key: 'showProfileServicesSection', label: 'Professional Services Section' },
  { key: 'showProfileFamilySection', label: 'Family Section' },
  { key: 'showProfilePortfolioSection', label: 'Portfolio Section' },
  { key: 'showProfileStatsSection', label: 'Stats Section' },
  { key: 'showProfileBookingSection', label: 'Book an Appointment Section' },
];

interface TenantSettingsViewClientProps {
  settings: TenantSettingsDTO;
  settingsId: number;
  organization?: TenantOrganizationDTO | null;
  initialTab?: TenantSettingsTab;
  /** Organization pages are platform super admin only; organization admins see the name without a link. */
  isPlatformSuperAdmin?: boolean;
}

export default function TenantSettingsViewClient({ settings, settingsId, organization, initialTab = 'general', isPlatformSuperAdmin = false }: TenantSettingsViewClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [activeTab, setActiveTab] = useState<TenantSettingsTab>(initialTab);
  const [logoUrlCopyFeedback, setLogoUrlCopyFeedback] = useState<string | null>(null);
  const siteTypeOptions = siteTypeOptionsWithCurrent(
    useRetailerTypeOptions('server', settings?.tenantId),
    settings?.siteType
  );
  const siteTypeLabel =
    siteTypeOptions.find((option) => option.value === settings?.siteType)?.label || settings?.siteType;

  const selectTab = (tab: TenantSettingsTab) => {
    setActiveTab(tab);
    if (!pathname) return;
    router.replace(`${pathname}${tenantSettingsTabQuery(tab)}`, { scroll: false });
  };
  const resolvedOrganizationName =
    organization?.organizationName?.trim() ||
    settings?.tenantOrganization?.organizationName?.trim() ||
    'Not linked';

  // Tab navigation with colorful icons
  const tabs = [
    { id: 'general' as const, label: 'General', icon: FaCog, color: 'blue' },
    { id: 'integrations' as const, label: 'Integrations', icon: FaCode, color: 'green' },
    { id: 'limits' as const, label: 'Limits', icon: FaCog, color: 'purple' },
    { id: 'homepageHero' as const, label: 'Homepage Hero', icon: FaImage, color: 'teal' },
    { id: 'customization' as const, label: 'Customization', icon: FaCode, color: 'orange' }
  ];

  return (
    <div className="rounded-2xl border-2 border-slate-200 bg-white/90 shadow-sm p-4 sm:p-6">
      {/* Tab Navigation */}
      <div className="mb-6 pb-4 border-b border-slate-200">
        <nav className="flex flex-wrap gap-2 w-full" aria-label="Settings sections">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const getColorClasses = (color: string) => {
              if (color === 'blue') {
                return {
                  active: 'bg-blue-100 text-blue-600 border-blue-500',
                  inactive: 'bg-blue-50 text-blue-400 border-transparent hover:bg-blue-100 hover:text-blue-500',
                  iconBgActive: 'bg-blue-100',
                  iconBgInactive: 'bg-blue-50',
                  iconTextActive: 'text-blue-600',
                  iconTextInactive: 'text-blue-400',
                  textActive: 'text-blue-700',
                  textInactive: 'text-blue-500'
                };
              } else if (color === 'green') {
                return {
                  active: 'bg-green-100 text-green-600 border-green-500',
                  inactive: 'bg-green-50 text-green-400 border-transparent hover:bg-green-100 hover:text-green-500',
                  iconBgActive: 'bg-green-100',
                  iconBgInactive: 'bg-green-50',
                  iconTextActive: 'text-green-600',
                  iconTextInactive: 'text-green-400',
                  textActive: 'text-green-700',
                  textInactive: 'text-green-500'
                };
              } else if (color === 'purple') {
                return {
                  active: 'bg-purple-100 text-purple-600 border-purple-500',
                  inactive: 'bg-purple-50 text-purple-400 border-transparent hover:bg-purple-100 hover:text-purple-500',
                  iconBgActive: 'bg-purple-100',
                  iconBgInactive: 'bg-purple-50',
                  iconTextActive: 'text-purple-600',
                  iconTextInactive: 'text-purple-400',
                  textActive: 'text-purple-700',
                  textInactive: 'text-purple-500'
                };
              } else if (color === 'teal') {
                return {
                  active: 'bg-teal-100 text-teal-600 border-teal-500',
                  inactive: 'bg-teal-50 text-teal-400 border-transparent hover:bg-teal-100 hover:text-teal-500',
                  iconBgActive: 'bg-teal-100',
                  iconBgInactive: 'bg-teal-50',
                  iconTextActive: 'text-teal-600',
                  iconTextInactive: 'text-teal-400',
                  textActive: 'text-teal-700',
                  textInactive: 'text-teal-500'
                };
              } else {
                return {
                  active: 'bg-orange-100 text-orange-600 border-orange-500',
                  inactive: 'bg-orange-50 text-orange-400 border-transparent hover:bg-orange-100 hover:text-orange-500',
                  iconBgActive: 'bg-orange-100',
                  iconBgInactive: 'bg-orange-50',
                  iconTextActive: 'text-orange-600',
                  iconTextInactive: 'text-orange-400',
                  textActive: 'text-orange-700',
                  textInactive: 'text-orange-500'
                };
              }
            };
            const colors = getColorClasses(tab.color);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => selectTab(tab.id)}
                className={`py-3 px-3 sm:px-4 border-2 font-semibold text-sm sm:text-base flex items-center gap-3 sm:gap-4 rounded-lg transition-all duration-300 flex-[1_1_calc(50%-0.25rem)] md:flex-[1_1_calc(33.333%-0.34rem)] min-w-[10rem] max-w-full ${
                  isActive ? colors.active : colors.inactive
                }`}
              >
                <div className={`flex-shrink-0 w-16 h-16 rounded-xl flex items-center justify-center transition-all duration-300 ${
                  isActive ? 'scale-105' : 'hover:scale-105'
                } ${isActive ? colors.iconBgActive : colors.iconBgInactive}`}>
                  <Icon className={`w-12 h-12 ${isActive ? colors.iconTextActive : colors.iconTextInactive}`} />
                </div>
                <span className={`whitespace-nowrap ${isActive ? colors.textActive : colors.textInactive}`}>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* General Tab */}
      {activeTab === 'general' && (
        <div className="space-y-6">
          <AdminViewSectionCard
            title="Identity & access"
            subtitle="Tenant ID, site type, registration, and contact"
            tone={ADMIN_VIEW_TONES.indigo}
            icon={<CogIcon />}
          >
            <AdminViewSubsection title="Core identity" tone={ADMIN_VIEW_TONES.violet}>
              <dl className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
                <AdminViewField label="Tenant ID">
                  <span className="font-mono">{settings?.tenantId}</span>
                </AdminViewField>
                <AdminViewField label="Site type">
                  {siteTypeLabel ? (
                    <span className="font-medium">
                      {siteTypeLabel}
                      {settings?.siteType && siteTypeLabel !== settings.siteType ? (
                        <span className="ml-2 font-mono text-xs text-gray-500">({settings.siteType})</span>
                      ) : null}
                    </span>
                  ) : (
                    <span className="text-gray-500">Not set</span>
                  )}
                </AdminViewField>
                <AdminViewField label="Tenant name" wide>
                  {textOrNotSet(settings?.tenantName)}
                </AdminViewField>
                <AdminViewField label="Repository URL" wide>
                  {settings?.repositoryUrl ? (
                    <a
                      href={settings.repositoryUrl}
                      className="text-blue-600 hover:text-blue-500 break-all"
                      target="_blank"
                      rel="noreferrer"
                    >
                      {settings.repositoryUrl}
                    </a>
                  ) : (
                    <span className="text-gray-500">No dedicated repository</span>
                  )}
                </AdminViewField>
                <AdminViewField label="Repository project folder" wide>
                  {settings?.repositoryProjectFolder?.trim() ? (
                    <span className="font-mono break-all">{settings.repositoryProjectFolder}</span>
                  ) : (
                    <span className="text-gray-500">Not set</span>
                  )}
                </AdminViewField>
                <AdminViewField label="Registrar details" wide>
                  <span className="whitespace-pre-wrap">
                    {settings?.registrarNotes?.trim() ? settings.registrarNotes : (
                      <span className="text-gray-500">{REGISTRAR_NOTES_PROMPT}</span>
                    )}
                  </span>
                </AdminViewField>
              </dl>
            </AdminViewSubsection>

            <AdminViewSubsection title="Organization & subscription" tone={ADMIN_VIEW_TONES.emerald}>
              <div className="space-y-4">
                <TenantSubscriptionPanel
                  organization={organization || settings?.tenantOrganization}
                />
                <dl className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
                  <AdminViewField label="Organization">
                    {organization?.id && isPlatformSuperAdmin ? (
                      <Link
                        href={`/admin/tenant-management/organizations/${organization.id}`}
                        className="text-blue-600 hover:text-blue-500"
                      >
                        {resolvedOrganizationName}
                      </Link>
                    ) : (
                      <span>{resolvedOrganizationName}</span>
                    )}
                  </AdminViewField>
                  {organization?.id && isPlatformSuperAdmin ? (
                    <AdminViewField label="Organization identity" wide>
                      <span className="text-gray-600">
                        Description and website are on the{' '}
                        <Link
                          href={`/admin/tenant-management/organizations/${organization.id}`}
                          className="text-blue-600 hover:text-blue-800 font-medium"
                        >
                          tenant organization
                        </Link>{' '}
                        record.
                      </span>
                    </AdminViewField>
                  ) : null}
                </dl>
              </div>
            </AdminViewSubsection>

            <AdminViewSubsection title="Registration & membership" tone={ADMIN_VIEW_TONES.teal}>
              <dl className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
                <AdminViewField label="User Registration">
                  <BoolBadge value={settings?.allowUserRegistration} />
                </AdminViewField>
                <AdminViewField label="Admin Approval Required">
                  <BoolBadge value={settings?.requireAdminApproval} yesLabel="Yes" noLabel="No" />
                </AdminViewField>
                <AdminViewField label="Guest Registration">
                  <BoolBadge value={settings?.enableGuestRegistration} />
                </AdminViewField>
                <AdminViewField label="Save Contact (vCard)">
                  <BoolBadge value={settings?.enableVcard} />
                </AdminViewField>
                <AdminViewField label="Membership Subscription Enabled">
                  <BoolBadge value={settings?.isMembershipSubscriptionEnabled} />
                </AdminViewField>
                <AdminViewField label="Membership payments go to">
                  {settings?.membershipStripeAccountMode === 'TENANT'
                    ? "The organization's own Stripe account"
                    : 'The platform Stripe account'}
                </AdminViewField>
                <AdminViewField label="Max Guests Per Attendee">
                  {settings?.maxGuestsPerAttendee ?? 'Not set'}
                </AdminViewField>
                <AdminViewField label="Default Event Capacity">
                  {settings?.defaultEventCapacity ?? 'Not set'}
                </AdminViewField>
              </dl>
            </AdminViewSubsection>

            {isPlatformSuperAdmin ? (
              <AdminViewSubsection title="Super admin switches" tone={ADMIN_VIEW_TONES.amber}>
                <dl className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
                  <AdminViewField label="Facility Rentals (super admin switch)">
                    {typeof settings?.facilityRentalsEnabled === 'boolean'
                      ? settings.facilityRentalsEnabled ? 'On' : 'Off'
                      : 'Not available yet (backend update pending)'}
                  </AdminViewField>
                  <AdminViewField label="Guest ticket checkout (super admin switch)">
                    {typeof settings?.guestCheckoutEnabled === 'boolean'
                      ? settings.guestCheckoutEnabled ? 'On' : 'Off'
                      : 'Not available yet (backend update pending)'}
                  </AdminViewField>
                </dl>
              </AdminViewSubsection>
            ) : null}

            <AdminViewSubsection title="Contact & social" tone={ADMIN_VIEW_TONES.sky}>
              <div className="space-y-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-sky-900 mb-3">Contact</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div className="rounded-xl border-2 border-cyan-200 bg-cyan-50/60 p-4 shadow-sm transition-all duration-200 hover:shadow-md min-w-0">
                      <p className="text-xs font-bold uppercase tracking-wide text-cyan-900">Email</p>
                      <p className="mt-1.5 text-sm font-medium text-slate-900 break-all">
                        {textOrNotSet(settings?.email)}
                      </p>
                    </div>
                    <div className="rounded-xl border-2 border-teal-200 bg-teal-50/60 p-4 shadow-sm transition-all duration-200 hover:shadow-md min-w-0">
                      <p className="text-xs font-bold uppercase tracking-wide text-teal-900">Phone</p>
                      <p className="mt-1.5 text-sm font-medium text-slate-900 break-all">
                        {textOrNotSet(settings?.phoneNumber)}
                      </p>
                    </div>
                    <div className="rounded-xl border-2 border-indigo-200 bg-indigo-50/60 p-4 shadow-sm transition-all duration-200 hover:shadow-md min-w-0 sm:col-span-2 lg:col-span-1">
                      <p className="text-xs font-bold uppercase tracking-wide text-indigo-900">Address</p>
                      <p className="mt-1.5 text-sm font-medium text-slate-900 whitespace-pre-line break-words">
                        {settings && formatOrganizationAddress(settings) ? (
                          formatOrganizationAddress(settings)
                        ) : (
                          <span className="text-slate-500">Not set</span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-sky-900 mb-3">Social links</p>
                  <SocialUrlList
                    variant="cards"
                    values={{
                      facebookUrl: settings?.facebookUrl,
                      instagramUrl: settings?.instagramUrl,
                      twitterUrl: settings?.twitterUrl,
                      linkedinUrl: settings?.linkedinUrl,
                      youtubeUrl: settings?.youtubeUrl,
                      tiktokUrl: settings?.tiktokUrl,
                      whatsappUrl: settings?.whatsappUrl,
                    }}
                  />
                </div>
              </div>
            </AdminViewSubsection>

            <AdminViewSubsection title="Record timestamps" tone={ADMIN_VIEW_TONES.fuchsia}>
              <dl className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
                <AdminViewField label="Created At">
                  {settings?.createdAt ? new Date(settings.createdAt).toLocaleDateString() : 'Unknown'}
                </AdminViewField>
                <AdminViewField label="Updated At">
                  {settings?.updatedAt ? new Date(settings.updatedAt).toLocaleDateString() : 'Unknown'}
                </AdminViewField>
              </dl>
            </AdminViewSubsection>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Homepage display"
            subtitle="Which homepage sections are visible"
            tone={ADMIN_VIEW_TONES.fuchsia}
            icon={<CogIcon />}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(
                [
                  { label: 'Events section', value: settings?.showEventsSectionInHomePage },
                  { label: 'Team members section', value: settings?.showTeamMembersSectionInHomePage },
                  { label: 'Sponsors section', value: settings?.showSponsorsSectionInHomePage },
                  {
                    label: 'Associates / business partners',
                    value: settings?.showAssociateOrBusinessPartnersSectionInHomePage,
                  },
                  {
                    label: 'League standings',
                    value: settings?.showLeagueStandingsSectionInHomePage,
                  },
                ] as const
              ).map((item, index) => (
                <VisibilityFlagCard
                  key={item.label}
                  label={item.label}
                  value={item.value}
                  toneIndex={index}
                />
              ))}
            </div>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Header menu"
            subtitle="Navigation items shown in the site header"
            tone={ADMIN_VIEW_TONES.sky}
            icon={<CogIcon />}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {HEADER_MENU_VIEW_FIELDS.map(({ key, label }, index) => (
                <VisibilityFlagCard
                  key={key}
                  label={label}
                  value={settings?.[key] as boolean | null | undefined}
                  toneIndex={index}
                />
              ))}
            </div>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Personal profile sections"
            subtitle="Profile page section visibility"
            tone={ADMIN_VIEW_TONES.violet}
            icon={<CogIcon />}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {PROFILE_SECTION_VIEW_FIELDS.map(({ key, label }, index) => (
                <VisibilityFlagCard
                  key={key}
                  label={label}
                  value={settings?.[key] as boolean | null | undefined}
                  toneIndex={index}
                />
              ))}
            </div>
          </AdminViewSectionCard>
        </div>
      )}

      {/* Integrations Tab */}
      {activeTab === 'integrations' && (
        <div className="space-y-6">
          <AdminViewSectionCard
            title="Messaging & ads"
            subtitle="WhatsApp, Twilio, email marketing, and AdSense"
            tone={ADMIN_VIEW_TONES.teal}
            icon={<CogIcon />}
          >
            <dl className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
              <AdminViewField label="WhatsApp Integration">
                <BoolBadge value={settings?.enableWhatsappIntegration} />
              </AdminViewField>
              <AdminViewField label="Email Marketing">
                <BoolBadge value={settings?.enableEmailMarketing} />
              </AdminViewField>
              <AdminViewField label="WhatsApp sender" wide>
                {settings?.whatsappSenderMode === 'TENANT'
                  ? `Own Twilio account: ${(settings.twilioWhatsappFrom || 'number missing').replace(/^whatsapp:/i, '')}, token ${
                      settings.twilioAuthTokenSet ? 'saved' : 'missing'
                    }, ${
                      settings.whatsappCredentialsVerifiedAt
                        ? `verified ${new Date(settings.whatsappCredentialsVerifiedAt).toLocaleString()}`
                        : 'not verified'
                    }`
                  : `Shared platform sender${
                      settings?.twilioWhatsappFrom ? ` (${settings.twilioWhatsappFrom.replace(/^whatsapp:/i, '')})` : ''
                    }`}
              </AdminViewField>
              <AdminViewField label="Twilio Account SID">{maskSid(settings?.twilioAccountSid)}</AdminViewField>
              <AdminViewField label="Twilio Auth Token">{secretSetBadge(settings?.twilioAuthTokenSet)}</AdminViewField>
              <AdminViewField label="Default Message Template">
                {textOrNotSet(settings?.whatsappDefaultTemplate)}
              </AdminViewField>
              <AdminViewField label="WhatsApp Notifications">
                <BoolBadge value={settings?.enableWhatsappNotifications} />
              </AdminViewField>
              <AdminViewField label="WhatsApp Marketing">
                <BoolBadge value={settings?.enableWhatsappMarketing} />
              </AdminViewField>
              <AdminViewField label="Max Messages Per Day">
                {settings?.whatsappMaxMessagesPerDay ?? 'Not set'}
              </AdminViewField>
              <AdminViewField label="Rate Limit (per minute)">
                {settings?.whatsappRateLimit ?? 'Not set'}
              </AdminViewField>
              <AdminViewField label="WhatsApp Webhook URL" wide>
                {settings?.whatsappWebhookUrl ? (
                  <span className="break-all font-mono text-xs">{settings.whatsappWebhookUrl}</span>
                ) : (
                  <span className="text-gray-500">Not set</span>
                )}
              </AdminViewField>
              <AdminViewField label="WhatsApp Webhook Token">
                {secretSetBadge(settings?.whatsappWebhookToken)}
              </AdminViewField>
              {settings?.emailProviderConfig ? (
                <AdminViewField label="Email Provider Config" wide>
                  <pre className="bg-gray-100 p-3 rounded-md text-xs overflow-x-auto">
                    {(() => {
                      try {
                        return JSON.stringify(JSON.parse(settings.emailProviderConfig), null, 2);
                      } catch {
                        return settings.emailProviderConfig;
                      }
                    })()}
                  </pre>
                </AdminViewField>
              ) : null}
              <AdminViewField label="Google AdSense">
                <BoolBadge value={settings?.enableGoogleAdsense} />
              </AdminViewField>
              {settings?.enableGoogleAdsense ? (
                <AdminViewField label="AdSense Publisher ID">
                  {settings.googleAdsensePublisherId ? (
                    <span className="font-mono">{settings.googleAdsensePublisherId}</span>
                  ) : (
                    <span className="text-gray-500">Not set</span>
                  )}
                </AdminViewField>
              ) : null}
              {settings?.enableGoogleAdsense && settings.googleAdsensePlacementsJson ? (
                <AdminViewField label="AdSense Placements" wide>
                  <pre className="bg-gray-100 p-3 rounded-md text-xs overflow-x-auto">
                    {(() => {
                      try {
                        return JSON.stringify(JSON.parse(settings.googleAdsensePlacementsJson), null, 2);
                      } catch {
                        return 'Invalid JSON in placements field';
                      }
                    })()}
                  </pre>
                </AdminViewField>
              ) : null}
            </dl>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Gas Station AI"
            subtitle="Gas station module and AI engine"
            tone={ADMIN_VIEW_TONES.emerald}
            icon={<CogIcon />}
          >
            <dl className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
              <AdminViewField label="Enable Gas Station Module">
                <BoolBadge value={settings?.enableGasStationModule} />
              </AdminViewField>
              <AdminViewField label="Daily Brief Hour (local)">
                {settings?.gasDailyBriefHourLocal !== undefined && settings?.gasDailyBriefHourLocal !== null
                  ? settings.gasDailyBriefHourLocal
                  : 'Not set'}
              </AdminViewField>
              <AdminViewField label="AI Engine Base URL" wide>
                {textOrNotSet(settings?.gasAiEngineBaseUrl)}
              </AdminViewField>
              <AdminViewField label="API Key Reference" wide>
                {textOrNotSet(settings?.gasAiEngineApiKeyRef)}
              </AdminViewField>
              <AdminViewField label="Webhook Token">
                {secretSetBadge(settings?.gasAiEngineWebhookToken)}
              </AdminViewField>
            </dl>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Retail module"
            subtitle="Retail AI engine and daily brief"
            tone={ADMIN_VIEW_TONES.violet}
            icon={<CogIcon />}
          >
            <dl className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
              <AdminViewField label="Enable Retail Module">
                <BoolBadge value={settings?.enableRetailModule} />
              </AdminViewField>
              <AdminViewField label="Daily Brief Hour (local)">
                {settings?.retailDailyBriefHourLocal !== undefined && settings?.retailDailyBriefHourLocal !== null
                  ? settings.retailDailyBriefHourLocal
                  : 'Not set'}
              </AdminViewField>
              <AdminViewField label="Retail AI Engine Base URL" wide>
                {textOrNotSet(settings?.retailAiEngineBaseUrl)}
              </AdminViewField>
              <AdminViewField label="API Key Reference" wide>
                {textOrNotSet(settings?.retailAiEngineApiKeyRef)}
              </AdminViewField>
              <AdminViewField label="Webhook Token">
                {secretSetBadge(settings?.retailAiEngineWebhookToken)}
              </AdminViewField>
            </dl>
          </AdminViewSectionCard>
        </div>
      )}

      {/* Limits Tab */}
      {activeTab === 'limits' && (
        <AdminViewSectionCard
          title="Usage limits"
          subtitle="Caps, capacity, and platform fee"
          tone={ADMIN_VIEW_TONES.amber}
          icon={<CogIcon />}
        >
          <dl className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
            <AdminViewField label="Max Events Per Month">
              {settings?.maxEventsPerMonth || 'Unlimited'}
            </AdminViewField>
            <AdminViewField label="Max Attendees Per Event">
              {settings?.maxAttendeesPerEvent || 'Unlimited'}
            </AdminViewField>
            <AdminViewField label="Default Event Capacity">
              {settings?.defaultEventCapacity || 'Not set'}
            </AdminViewField>
            <AdminViewField label="Platform Fee Percentage">
              {settings?.platformFeePercentage !== undefined && settings?.platformFeePercentage !== null
                ? `${settings.platformFeePercentage}%`
                : 'Not set'}
            </AdminViewField>
          </dl>
        </AdminViewSectionCard>
      )}

      {/* Homepage Hero Tab */}
      {activeTab === 'homepageHero' && (
        <AdminViewSectionCard
          title="Homepage hero"
          subtitle="Default hero slides and display mode"
          tone={ADMIN_VIEW_TONES.cyan}
          icon={<CogIcon />}
        >
          <TenantDefaultHeroView
            settingsId={settingsId}
            displayEventHeroImages={settings?.displayEventHeroImages}
            defaultHeroImageUrlsJson={settings?.defaultHeroImageUrlsJson}
            defaultHeroDisplayMode={settings?.defaultHeroDisplayMode}
            defaultHeroIncludeWithEvents={settings?.defaultHeroIncludeWithEvents}
            defaultHeroMaxDisplayCount={settings?.defaultHeroMaxDisplayCount}
          />
        </AdminViewSectionCard>
      )}

      {/* Customization Tab */}
      {activeTab === 'customization' && (
        <div className="space-y-6">
          <AdminViewSectionCard
            title="Custom styling"
            subtitle="Tenant CSS and JavaScript overrides"
            tone={ADMIN_VIEW_TONES.orange}
            icon={<CogIcon />}
          >
            <dl className="space-y-6">
              <AdminViewField label="Custom CSS" wide>
                {settings?.customCss ? (
                  <pre className="bg-orange-50/80 p-3 rounded-md text-xs overflow-x-auto border border-orange-100">
                    {settings.customCss}
                  </pre>
                ) : (
                  <span className="text-sm text-gray-500">No custom CSS</span>
                )}
              </AdminViewField>
              <AdminViewField label="Custom JavaScript" wide>
                {settings?.customJs ? (
                  <pre className="bg-orange-50/80 p-3 rounded-md text-xs overflow-x-auto border border-orange-100">
                    {settings.customJs}
                  </pre>
                ) : (
                  <span className="text-sm text-gray-500">No custom JavaScript</span>
                )}
              </AdminViewField>
            </dl>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Homepage display (customization)"
            subtitle="Visibility toggles also shown under General"
            tone={ADMIN_VIEW_TONES.fuchsia}
            icon={<CogIcon />}
          >
            <dl className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
              <AdminViewField label="Show Events Section">
                <BoolBadge value={settings?.showEventsSectionInHomePage} yesLabel="Visible" noLabel="Hidden" />
              </AdminViewField>
              <AdminViewField label="Show Team Members Section">
                <BoolBadge value={settings?.showTeamMembersSectionInHomePage} yesLabel="Visible" noLabel="Hidden" />
              </AdminViewField>
              <AdminViewField label="Show Sponsors Section">
                <BoolBadge value={settings?.showSponsorsSectionInHomePage} yesLabel="Visible" noLabel="Hidden" />
              </AdminViewField>
              <AdminViewField label="League standings on homepage">
                <BoolBadge value={settings?.showLeagueStandingsSectionInHomePage} yesLabel="Visible" noLabel="Hidden" />
              </AdminViewField>
              <AdminViewField label="Leagues in header">
                <BoolBadge value={settings?.showHeaderLeagues} yesLabel="Visible" noLabel="Hidden" />
              </AdminViewField>
              <AdminViewField label="News advertisements">
                <BoolBadge value={settings?.showNewsAdvertisements !== false} yesLabel="Visible" noLabel="Hidden" />
              </AdminViewField>
              <AdminViewField label="Membership Subscription Enabled">
                <BoolBadge value={settings?.isMembershipSubscriptionEnabled} />
              </AdminViewField>
            </dl>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Email branding"
            subtitle="Header image and footer HTML for outbound email"
            tone={ADMIN_VIEW_TONES.sky}
            icon={<CogIcon />}
          >
            <div className="space-y-6">
              <div>
                <h4 className="text-sm font-semibold text-slate-800 mb-3">Email Header Image</h4>
                {settings?.emailHeaderImageUrl ? (
                  <div className="rounded-xl border-2 border-slate-200 overflow-hidden bg-white shadow-sm max-w-xl">
                    <div className="bg-slate-100 p-4 flex justify-center">
                      <Image
                        src={settings.emailHeaderImageUrl}
                        alt="Email header image"
                        width={400}
                        height={200}
                        className="max-w-full h-auto max-h-48 rounded-lg object-contain"
                      />
                    </div>
                    <AdminImageCardMeta
                      title="Email header image"
                      href={settings.emailHeaderImageUrl}
                      openLabel="Open image"
                    />
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No email header image uploaded</p>
                )}
              </div>
              <div>
                <h4 className="text-sm font-semibold text-slate-800 mb-3">Email Footer HTML</h4>
                {settings?.emailFooterHtmlUrl ? (
                  <div className="p-4 bg-sky-50/80 border border-sky-200 rounded-lg">
                    <p className="text-sm text-gray-700 mb-2">Email Footer HTML File:</p>
                    <a
                      href={settings.emailFooterHtmlUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:text-blue-800 underline text-sm flex items-center gap-2"
                    >
                      {settings.emailFooterHtmlUrl}
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                    </a>
                    <p className="text-xs text-gray-500 mt-3">
                      Suitable as a Contact Us email template when the send pipeline references this footer URL.
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No email footer HTML file uploaded</p>
                )}
              </div>
            </div>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Brand colors & logo"
            subtitle="Primary/secondary colors and logo URL for this tenant"
            tone={ADMIN_VIEW_TONES.rose}
            icon={<CogIcon />}
          >
            <div className="space-y-6">
              <div>
                <p className="text-sm text-gray-600 mb-4">Colors for this tenant ID, shown with the logo.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex items-center gap-3">
                    <span
                      className="h-10 w-10 rounded-lg border border-rose-200"
                      style={{ backgroundColor: settings?.primaryColor || 'transparent' }}
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-sm font-medium text-gray-700">Primary color</p>
                      <p className="font-mono text-sm text-gray-900">{settings?.primaryColor || 'Not set'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className="h-10 w-10 rounded-lg border border-rose-200"
                      style={{ backgroundColor: settings?.secondaryColor || 'transparent' }}
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-sm font-medium text-gray-700">Secondary color</p>
                      <p className="font-mono text-sm text-gray-900">{settings?.secondaryColor || 'Not set'}</p>
                    </div>
                  </div>
                </div>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-slate-800 mb-2">Tenant Logo</h4>
                <p className="text-sm text-gray-600 mb-3">
                  Copy this URL for satellite domain branding or other apps. It updates when you upload or remove the logo.
                </p>
            <div className="flex flex-col sm:flex-row gap-2 sm:items-stretch mb-4">
              <input
                type="text"
                readOnly
                value={settings?.logoImageUrl || ''}
                placeholder="No logo URL yet — upload an image on the edit page"
                className="flex-1 min-w-0 text-xs sm:text-sm font-mono border border-gray-300 rounded-lg px-3 py-2.5 bg-gray-50 text-gray-800"
                title={settings?.logoImageUrl || undefined}
                aria-label="Current tenant logo URL"
              />
              <button
                type="button"
                disabled={!settings?.logoImageUrl?.trim()}
                onClick={async () => {
                  if (!settings?.logoImageUrl?.trim()) return;
                  try {
                    await navigator.clipboard.writeText(settings.logoImageUrl.trim());
                    setLogoUrlCopyFeedback('Copied to clipboard');
                    setTimeout(() => setLogoUrlCopyFeedback(null), 2500);
                  } catch {
                    setLogoUrlCopyFeedback('Could not copy');
                    setTimeout(() => setLogoUrlCopyFeedback(null), 2500);
                  }
                }}
                className="flex-shrink-0 h-11 sm:h-auto sm:min-w-[7rem] px-4 rounded-xl bg-blue-100 hover:bg-blue-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center justify-center gap-2 transition-all duration-300 hover:scale-105"
                title="Copy logo URL"
                aria-label="Copy logo URL"
              >
                <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                <span className="font-semibold text-blue-700">Copy URL</span>
              </button>
            </div>
            {logoUrlCopyFeedback && (
              <p className="text-xs text-green-700 font-medium mb-3">{logoUrlCopyFeedback}</p>
            )}
            {settings?.logoImageUrl ? (
              <div className="rounded-xl border-2 border-slate-200 overflow-hidden bg-white shadow-sm max-w-xs">
                <div className="bg-slate-100 p-4 flex justify-center">
                  <Image
                    src={settings.logoImageUrl}
                    alt="Tenant logo"
                    width={200}
                    height={200}
                    className="max-w-full h-auto max-h-48 rounded-lg object-contain"
                  />
                </div>
                <AdminImageCardMeta title="Tenant logo" href={settings.logoImageUrl} openLabel="Open image" />
              </div>
            ) : (
              <p className="text-sm text-gray-500">No logo image uploaded</p>
            )}
              </div>
            </div>
          </AdminViewSectionCard>
        </div>
      )}
    </div>
  );
}

