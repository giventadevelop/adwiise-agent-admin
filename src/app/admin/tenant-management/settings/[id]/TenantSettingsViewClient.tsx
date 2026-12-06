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

const REGISTRAR_NOTES_PROMPT =
  'Paste the registrar name, the domain, the name servers, and any URL-forwarding notes. You can update this later on the request.';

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
    <div className="bg-white rounded-lg shadow-md p-6">
      {/* Tab Navigation */}
      <div className="mb-6 pb-4 border-b border-gray-200">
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
          <h3 className="text-lg font-medium text-gray-900">General Settings</h3>
          <dl className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-medium text-gray-500">Tenant ID</dt>
              <dd className="mt-1 text-sm text-gray-900 font-mono">{settings?.tenantId}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-sm font-medium text-gray-500">Repository URL</dt>
              <dd className="mt-1 text-sm text-gray-900 break-all">
                {settings?.repositoryUrl ? (
                  <a
                    href={settings.repositoryUrl}
                    className="text-blue-600 hover:text-blue-500"
                    target="_blank"
                    rel="noreferrer"
                  >
                    {settings.repositoryUrl}
                  </a>
                ) : (
                  <span className="text-gray-500">No dedicated repository</span>
                )}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-sm font-medium text-gray-500">Registrar details</dt>
              <dd className="mt-1 text-sm text-gray-900 whitespace-pre-wrap">
                {settings?.registrarNotes?.trim() ? (
                  settings.registrarNotes
                ) : (
                  <span className="text-gray-500">{REGISTRAR_NOTES_PROMPT}</span>
                )}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <TenantSubscriptionPanel
                organization={organization || settings?.tenantOrganization}
              />
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Organization</dt>
              <dd className="mt-1 text-sm text-gray-900">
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
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">User Registration</dt>
              <dd className="mt-1">
                {settings?.allowUserRegistration ? (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    <svg className="w-5 h-5 mr-1 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Enabled
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                    <svg className="w-5 h-5 mr-1 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    Disabled
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Admin Approval Required</dt>
              <dd className="mt-1">
                {settings?.requireAdminApproval ? (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    <svg className="w-5 h-5 mr-1 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Yes
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                    <svg className="w-5 h-5 mr-1 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    No
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Guest Registration</dt>
              <dd className="mt-1">
                {settings?.enableGuestRegistration ? (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    <svg className="w-5 h-5 mr-1 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Enabled
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                    <svg className="w-5 h-5 mr-1 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    Disabled
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Membership Subscription Enabled</dt>
              <dd className="mt-1">
                {settings?.isMembershipSubscriptionEnabled ? (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    <svg className="w-5 h-5 mr-1 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Enabled
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                    <svg className="w-5 h-5 mr-1 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    Disabled
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Membership payments go to</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {settings?.membershipStripeAccountMode === 'TENANT'
                  ? "The organization's own Stripe account"
                  : 'The platform Stripe account'}
              </dd>
            </div>
            {isPlatformSuperAdmin && (
              <>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Facility Rentals (super admin switch)</dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    {typeof settings?.facilityRentalsEnabled === 'boolean'
                      ? settings.facilityRentalsEnabled ? 'On' : 'Off'
                      : 'Not available yet (backend update pending)'}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Guest ticket checkout (super admin switch)</dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    {typeof settings?.guestCheckoutEnabled === 'boolean'
                      ? settings.guestCheckoutEnabled ? 'On' : 'Off'
                      : 'Not available yet (backend update pending)'}
                  </dd>
                </div>
              </>
            )}
            <div>
              <dt className="text-sm font-medium text-gray-500">Max Guests Per Attendee</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {settings?.maxGuestsPerAttendee || 'Not set'}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Default Event Capacity</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {settings?.defaultEventCapacity || 'Not set'}
              </dd>
            </div>
            {organization?.id && isPlatformSuperAdmin && (
              <div className="sm:col-span-2">
                <dt className="text-sm font-medium text-gray-500">Organization identity</dt>
                <dd className="mt-1 text-sm text-gray-600">
                  Description and website are on the{' '}
                  <Link
                    href={`/admin/tenant-management/organizations/${organization.id}`}
                    className="text-blue-600 hover:text-blue-800 font-medium"
                  >
                    tenant organization
                  </Link>{' '}
                  record.
                </dd>
              </div>
            )}
            {settings?.email && (
              <div>
                <dt className="text-sm font-medium text-gray-500">Email</dt>
                <dd className="mt-1 text-sm text-gray-900">{settings.email}</dd>
              </div>
            )}
            {settings?.phoneNumber && (
              <div>
                <dt className="text-sm font-medium text-gray-500">Phone Number</dt>
                <dd className="mt-1 text-sm text-gray-900">{settings.phoneNumber}</dd>
              </div>
            )}
            {settings && formatOrganizationAddress(settings) && (
              <div>
                <dt className="text-sm font-medium text-gray-500">Address</dt>
                <dd className="mt-1 whitespace-pre-line text-sm text-gray-900">
                  {formatOrganizationAddress(settings)}
                </dd>
              </div>
            )}
            <SocialUrlList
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
            <div>
              <dt className="text-sm font-medium text-gray-500">Created At</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {settings?.createdAt
                  ? new Date(settings.createdAt).toLocaleDateString()
                  : 'Unknown'}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Updated At</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {settings?.updatedAt
                  ? new Date(settings.updatedAt).toLocaleDateString()
                  : 'Unknown'}
              </dd>
            </div>
          </dl>
        </div>
      )}

      {/* Integrations Tab */}
      {activeTab === 'integrations' && (
        <div className="space-y-6">
          <h3 className="text-lg font-medium text-gray-900">Integration Settings</h3>
          <dl className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-medium text-gray-500">WhatsApp Integration</dt>
              <dd className="mt-1">
                {settings?.enableWhatsappIntegration ? (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    <svg className="w-5 h-5 mr-1 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Enabled
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                    <svg className="w-5 h-5 mr-1 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    Disabled
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Email Marketing</dt>
              <dd className="mt-1">
                {settings?.enableEmailMarketing ? (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    <svg className="w-5 h-5 mr-1 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Enabled
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                    <svg className="w-5 h-5 mr-1 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    Disabled
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">WhatsApp sender</dt>
              <dd className="mt-1 text-sm text-gray-900">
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
              </dd>
            </div>
            {settings?.whatsappMaxMessagesPerDay && (
              <div>
                <dt className="text-sm font-medium text-gray-500">Max Messages Per Day</dt>
                <dd className="mt-1 text-sm text-gray-900">{settings.whatsappMaxMessagesPerDay}</dd>
              </div>
            )}
            {settings?.whatsappRateLimit && (
              <div>
                <dt className="text-sm font-medium text-gray-500">Rate Limit (per minute)</dt>
                <dd className="mt-1 text-sm text-gray-900">{settings.whatsappRateLimit}</dd>
              </div>
            )}
            {settings?.emailProviderConfig && (
              <div className="sm:col-span-2">
                <dt className="text-sm font-medium text-gray-500">Email Provider Config</dt>
                <dd className="mt-1">
                  <pre className="bg-gray-100 p-3 rounded-md text-xs overflow-x-auto">
                    {JSON.stringify(JSON.parse(settings.emailProviderConfig), null, 2)}
                  </pre>
                </dd>
              </div>
            )}
            <div>
              <dt className="text-sm font-medium text-gray-500">Google AdSense</dt>
              <dd className="mt-1">
                {settings?.enableGoogleAdsense ? (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    <svg className="w-5 h-5 mr-1 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Enabled
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                    <svg className="w-5 h-5 mr-1 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    Disabled
                  </span>
                )}
              </dd>
            </div>
            {settings?.enableGoogleAdsense && settings.googleAdsensePublisherId && (
              <div>
                <dt className="text-sm font-medium text-gray-500">AdSense Publisher ID</dt>
                <dd className="mt-1 text-sm text-gray-900 font-mono">{settings.googleAdsensePublisherId}</dd>
              </div>
            )}
            {settings?.enableGoogleAdsense && settings.googleAdsensePlacementsJson && (() => {
              try {
                return (
                  <div className="sm:col-span-2">
                    <dt className="text-sm font-medium text-gray-500">AdSense Placements</dt>
                    <dd className="mt-1">
                      <pre className="bg-gray-100 p-3 rounded-md text-xs overflow-x-auto">
                        {JSON.stringify(JSON.parse(settings.googleAdsensePlacementsJson), null, 2)}
                      </pre>
                    </dd>
                  </div>
                );
              } catch {
                return (
                  <div className="sm:col-span-2">
                    <dt className="text-sm font-medium text-gray-500">AdSense Placements</dt>
                    <dd className="mt-1 text-sm text-red-600">Invalid JSON in placements field</dd>
                  </div>
                );
              }
            })()}
          </dl>
        </div>
      )}

      {/* Limits Tab */}
      {activeTab === 'limits' && (
        <div className="space-y-6">
          <h3 className="text-lg font-medium text-gray-900">Usage Limits</h3>
          <dl className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-medium text-gray-500">Max Events Per Month</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {settings?.maxEventsPerMonth || 'Unlimited'}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Max Attendees Per Event</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {settings?.maxAttendeesPerEvent || 'Unlimited'}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Default Event Capacity</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {settings?.defaultEventCapacity || 'Not set'}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Platform Fee Percentage</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {settings?.platformFeePercentage !== undefined && settings?.platformFeePercentage !== null
                  ? `${settings.platformFeePercentage}%`
                  : 'Not set'}
              </dd>
            </div>
          </dl>
        </div>
      )}

      {/* Homepage Hero Tab */}
      {activeTab === 'homepageHero' && (
        <TenantDefaultHeroView
          settingsId={settingsId}
          displayEventHeroImages={settings?.displayEventHeroImages}
          defaultHeroImageUrlsJson={settings?.defaultHeroImageUrlsJson}
          defaultHeroDisplayMode={settings?.defaultHeroDisplayMode}
          defaultHeroIncludeWithEvents={settings?.defaultHeroIncludeWithEvents}
          defaultHeroMaxDisplayCount={settings?.defaultHeroMaxDisplayCount}
        />
      )}

      {/* Customization Tab */}
      {activeTab === 'customization' && (
        <div className="space-y-6">
          <h3 className="text-lg font-medium text-gray-900">Custom Styling</h3>

          {/* Custom CSS */}
          <div>
            <dt className="text-sm font-medium text-gray-500 mb-2">Custom CSS</dt>
            <dd className="mt-1">
              {settings?.customCss ? (
                <pre className="bg-gray-100 p-3 rounded-md text-xs overflow-x-auto">
                  {settings.customCss}
                </pre>
              ) : (
                <span className="text-sm text-gray-500">No custom CSS</span>
              )}
            </dd>
          </div>

          {/* Custom JavaScript */}
          <div>
            <dt className="text-sm font-medium text-gray-500 mb-2">Custom JavaScript</dt>
            <dd className="mt-1">
              {settings?.customJs ? (
                <pre className="bg-gray-100 p-3 rounded-md text-xs overflow-x-auto">
                  {settings.customJs}
                </pre>
              ) : (
                <span className="text-sm text-gray-500">No custom JavaScript</span>
              )}
            </dd>
          </div>

          {/* Homepage Display Settings */}
          <div className="border-t border-gray-200 pt-6">
            <h4 className="text-md font-medium text-gray-900 mb-4">Homepage Display Settings</h4>
            <dl className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
              <div>
                <dt className="text-sm font-medium text-gray-500">Show Events Section</dt>
                <dd className="mt-1">
                  {settings?.showEventsSectionInHomePage ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                      <svg className="w-5 h-5 mr-1 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      Visible
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                      <svg className="w-5 h-5 mr-1 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      Hidden
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Show Team Members Section</dt>
                <dd className="mt-1">
                  {settings?.showTeamMembersSectionInHomePage ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                      <svg className="w-5 h-5 mr-1 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      Visible
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                      <svg className="w-5 h-5 mr-1 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      Hidden
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Show Sponsors Section</dt>
                <dd className="mt-1">
                  {settings?.showSponsorsSectionInHomePage ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                      <svg className="w-5 h-5 mr-1 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      Visible
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                      <svg className="w-5 h-5 mr-1 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      Hidden
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">League standings on homepage</dt>
                <dd className="mt-1">
                  {settings?.showLeagueStandingsSectionInHomePage ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">Visible</span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">Hidden</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Leagues in header</dt>
                <dd className="mt-1">
                  {settings?.showHeaderLeagues ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">Visible</span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">Hidden</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">News advertisements</dt>
                <dd className="mt-1">
                  {settings?.showNewsAdvertisements !== false ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">Visible</span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">Hidden</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Membership Subscription Enabled</dt>
                <dd className="mt-1">
                  {settings?.isMembershipSubscriptionEnabled ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                      <svg className="w-5 h-5 mr-1 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      Enabled
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                      <svg className="w-5 h-5 mr-1 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      Disabled
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </div>

          {/* Email Header Image */}
          <div className="border-t border-gray-200 pt-6">
            <h4 className="text-md font-medium text-gray-900 mb-4">Email Header Image</h4>
            {settings?.emailHeaderImageUrl ? (
              <div className="p-4 bg-gray-50 border border-gray-300 rounded-lg">
                <div className="relative inline-block mb-2">
                  <Image
                    src={settings.emailHeaderImageUrl}
                    alt="Email header image"
                    width={400}
                    height={200}
                    className="max-w-full h-auto max-h-48 rounded-lg border border-gray-300 object-contain"
                  />
                </div>
                <p className="text-sm text-gray-700 mb-2">Email Header Image URL:</p>
                <a
                  href={settings.emailHeaderImageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:text-blue-800 underline text-sm flex items-center gap-2"
                >
                  {settings.emailHeaderImageUrl}
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </a>
              </div>
            ) : (
              <p className="text-sm text-gray-500">No email header image uploaded</p>
            )}
          </div>

          {/* Email Footer HTML */}
          <div className="border-t border-gray-200 pt-6">
            <h4 className="text-md font-medium text-gray-900 mb-4">Email Footer HTML</h4>
            {settings?.emailFooterHtmlUrl ? (
              <div className="p-4 bg-gray-50 border border-gray-300 rounded-lg">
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

          {/* Brand colors */}
          <div className="border-t border-gray-200 pt-6">
            <h4 className="text-md font-medium text-gray-900 mb-2">Brand colors</h4>
            <p className="text-sm text-gray-600 mb-4">Colors for this tenant ID, shown with the logo.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-center gap-3">
                <span
                  className="h-10 w-10 rounded-lg border border-gray-300"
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
                  className="h-10 w-10 rounded-lg border border-gray-300"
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

          {/* Tenant Logo */}
          <div className="border-t border-gray-200 pt-6">
            <h4 className="text-md font-medium text-gray-900 mb-2">Tenant Logo</h4>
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
              <div className="relative inline-block">
                <Image
                  src={settings.logoImageUrl}
                  alt="Tenant logo"
                  width={200}
                  height={200}
                  className="max-w-full h-auto max-h-48 rounded-lg border border-gray-300 object-contain"
                />
              </div>
            ) : (
              <p className="text-sm text-gray-500">No logo image uploaded</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

