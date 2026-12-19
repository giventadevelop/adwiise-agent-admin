'use client';

import { stageFileIfLarge } from '@/lib/media/directMediaUpload';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import type { TenantSettingsDTO, TenantSettingsFormDTO, TenantOrganizationDTO } from '@/app/admin/tenant-management/types';
import { uploadEmailFooterHtmlClient, uploadTenantLogoClient, uploadEmailHeaderImageClient } from '@/app/admin/tenant-management/settings/ApiServerActions';
import { patchTenantSetting } from '@/app/admin/tenant-management/settings/ApiServerActions';
import SaveStatusDialog, { type SaveStatus } from '@/components/SaveStatusDialog';
import {
  DEFAULT_MAX_DISPLAY_COUNT,
  clampHeroMaxDisplayCount,
  parseTenantDefaultHeroSlides,
  serializeDefaultHeroSlides,
  type DefaultHeroDisplayMode,
  type DefaultHeroSlide,
} from '@/lib/hero/defaultHeroImages';
import TenantDefaultHeroManager from '@/app/admin/tenant-management/components/TenantDefaultHeroManager';
import TenantOrganizationSearchSelect from '@/app/admin/tenant-management/components/TenantOrganizationSearchSelect';
import TenantSubscriptionPanel from '@/app/admin/tenant-management/components/TenantSubscriptionPanel';
import TenantPaymentGateways from '@/app/admin/tenant-management/components/TenantPaymentGateways';
import MembershipStripeAccountPanel from '@/app/admin/tenant-management/components/MembershipStripeAccountPanel';
import { tenantSettingsTabQuery, type TenantSettingsTab } from '@/lib/tenantSettingsTabs';
import { REGISTRAR_NOTES_PROMPT } from '@/lib/onboarding/onboardingShared';
import { usePathname, useRouter } from 'next/navigation';
import { backendHasSiteFeatureSwitches, SITE_FEATURE_SWITCH_DEFAULTS } from '@/lib/tenantFeatureSwitches';
import Link from 'next/link';
import GoogleAdsensePlacementsFields from '@/app/admin/tenant-management/components/GoogleAdsensePlacementsFields';
import { SocialUrlInputs } from '@/app/admin/tenant-management/components/SocialUrlFields';
import {
  adsensePlacementFieldsFromJson,
  serializeAdsensePlacementFields,
  validateAdsenseSlotId,
  collectAdsensePlacementFieldErrors,
  validateGoogleAdsenseForSave,
  type AdsensePlacementFields,
  type AdsenseRegionId,
} from '@/lib/adsense/parseAdsensePlacements';
import {
  validateWhatsappIntegrationForSave,
  type WhatsappIntegrationField,
} from '@/lib/integrations/validateTenantIntegrationsForSave';
import { IMAGE_MAX_LABEL } from '@/lib/media/uploadLimits';
import { useRetailerTypeOptions } from '@/lib/onboarding/useRetailerTypeOptions';
import { AdminImageCardMeta } from '@/components/admin/AdminImagePreviewCard';
import {
  AdminViewSectionCard,
  AdminViewSubsection,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';

const TOGGLE_CARD_TONES = [
  'border-fuchsia-200 bg-fuchsia-50/60',
  'border-violet-200 bg-violet-50/60',
  'border-sky-200 bg-sky-50/60',
  'border-teal-200 bg-teal-50/60',
  'border-amber-200 bg-amber-50/60',
  'border-indigo-200 bg-indigo-50/60',
  'border-rose-200 bg-rose-50/60',
  'border-cyan-200 bg-cyan-50/60',
  'border-emerald-200 bg-emerald-50/60',
  'border-orange-200 bg-orange-50/60',
] as const;

function SectionSvgIcon({ d, d2 }: { d: string; d2?: string }) {
  return (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} />
      {d2 ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d2} /> : null}
    </svg>
  );
}

interface TenantSettingsFormProps {
  initialData?: TenantSettingsDTO & { organizationId?: number };
  onSubmit: (data: TenantSettingsFormDTO) => Promise<void>;
  onCancel: () => void;
  loading?: boolean;
  mode: 'create' | 'edit';
  availableOrganizations?: TenantOrganizationDTO[];
  settingsId?: number; // Pass settingsId explicitly for uploads
  initialTab?: TenantSettingsTab;
  /** Platform super admin: may edit the repository URL and folder and the subscription, and open organization pages. */
  canEditRepositoryUrl?: boolean;
}

export default function TenantSettingsForm({
  initialData,
  onSubmit,
  onCancel,
  loading = false,
  mode,
  availableOrganizations = [],
  settingsId: propSettingsId,
  initialTab = 'general',
  canEditRepositoryUrl = false,
}: TenantSettingsFormProps) {
  const router = useRouter();
  const pathname = usePathname();
  const siteTypeOptions = useRetailerTypeOptions('server');
  const siteTypeChoices =
    initialData?.siteType && !siteTypeOptions.some((option) => option.value === initialData.siteType)
      ? [{ value: initialData.siteType, label: initialData.siteType, hint: '' }, ...siteTypeOptions]
      : siteTypeOptions;
  const [activeTab, setActiveTab] = useState<TenantSettingsTab>(initialTab);
  const [removeSavedTwilioToken, setRemoveSavedTwilioToken] = useState(false);
  const selectTab = useCallback(
    (tab: TenantSettingsTab) => {
      setActiveTab(tab);
      if (!pathname) return;
      router.replace(`${pathname}${tenantSettingsTabQuery(tab)}`, { scroll: false });
    },
    [pathname, router]
  );
  const [uploadingFooterHtml, setUploadingFooterHtml] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingHeaderImage, setUploadingHeaderImage] = useState(false);
  const [isDraggingFooterHtml, setIsDraggingFooterHtml] = useState(false);
  const [isDraggingLogo, setIsDraggingLogo] = useState(false);
  const [isDraggingHeaderImage, setIsDraggingHeaderImage] = useState(false);
  const [footerHtmlUploadStatus, setFooterHtmlUploadStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const [footerHtmlUploadMessage, setFooterHtmlUploadMessage] = useState<string>('');
  const [testConnectionDialog, setTestConnectionDialog] = useState<{
    status: SaveStatus;
    title: string;
    message: string;
  } | null>(null);
  const [logoUploadStatus, setLogoUploadStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const [logoUploadMessage, setLogoUploadMessage] = useState<string>('');
  const [headerImageUploadStatus, setHeaderImageUploadStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const [headerImageUploadMessage, setHeaderImageUploadMessage] = useState<string>('');
  const [logoUrlCopyFeedback, setLogoUrlCopyFeedback] = useState<string | null>(null);
  const [heroSlides, setHeroSlides] = useState<DefaultHeroSlide[]>(() =>
    parseTenantDefaultHeroSlides(initialData)
  );
  const [adsensePlacements, setAdsensePlacements] = useState<AdsensePlacementFields>(() =>
    adsensePlacementFieldsFromJson(initialData?.googleAdsensePlacementsJson)
  );
  const [adsensePlacementErrors, setAdsensePlacementErrors] = useState<
    Partial<Record<AdsenseRegionId, string>>
  >({});
  const [adsensePlacementsFormError, setAdsensePlacementsFormError] = useState('');
  const [formSaveValidationDialog, setFormSaveValidationDialog] = useState<{
    message: string;
    details: string[];
  } | null>(null);

  useEffect(() => {
    setAdsensePlacements(adsensePlacementFieldsFromJson(initialData?.googleAdsensePlacementsJson));
    setAdsensePlacementErrors({});
    setAdsensePlacementsFormError('');
  }, [initialData?.id, initialData?.googleAdsensePlacementsJson]);

  const footerHtmlFileInputRef = useRef<HTMLInputElement>(null);
  const logoFileInputRef = useRef<HTMLInputElement>(null);
  const headerImageFileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setValue,
    setError,
    watch,
    reset
  } = useForm<TenantSettingsFormDTO>({
    defaultValues: {
      tenantId: initialData?.tenantId || '',
      organizationId: initialData?.organizationId,
      siteType: initialData?.siteType || 'EVENT_ORG',
      repositoryUrl: initialData?.repositoryUrl || '',
      repositoryProjectFolder: initialData?.repositoryProjectFolder || '',
      allowUserRegistration: initialData?.allowUserRegistration ?? true,
      requireAdminApproval: initialData?.requireAdminApproval ?? false,
      enableWhatsappIntegration: initialData?.enableWhatsappIntegration ?? false,
      enableEmailMarketing: initialData?.enableEmailMarketing ?? false,
      enableGoogleAdsense: initialData?.enableGoogleAdsense ?? false,
      googleAdsensePublisherId: initialData?.googleAdsensePublisherId || '',
      googleAdsensePlacementsJson: initialData?.googleAdsensePlacementsJson || '',
      whatsappApiKey: initialData?.whatsappApiKey || '',
      emailProviderConfig: initialData?.emailProviderConfig || '',
      maxEventsPerMonth: initialData?.maxEventsPerMonth || undefined,
      maxAttendeesPerEvent: initialData?.maxAttendeesPerEvent || undefined,
      enableGuestRegistration: initialData?.enableGuestRegistration ?? true,
      facilityRentalsEnabled: initialData?.facilityRentalsEnabled ?? SITE_FEATURE_SWITCH_DEFAULTS.facilityRentalsEnabled,
      guestCheckoutEnabled: initialData?.guestCheckoutEnabled ?? SITE_FEATURE_SWITCH_DEFAULTS.guestCheckoutEnabled,
      maxGuestsPerAttendee: initialData?.maxGuestsPerAttendee || 5,
      defaultEventCapacity: initialData?.defaultEventCapacity || 100,
      platformFeePercentage: initialData?.platformFeePercentage || undefined,
      customCss: initialData?.customCss || '',
      customJs: initialData?.customJs || '',
      showEventsSectionInHomePage: initialData?.showEventsSectionInHomePage ?? true,
      showTeamMembersSectionInHomePage: initialData?.showTeamMembersSectionInHomePage ?? true,
      showSponsorsSectionInHomePage: initialData?.showSponsorsSectionInHomePage ?? true,
      showAssociateOrBusinessPartnersSectionInHomePage:
        initialData?.showAssociateOrBusinessPartnersSectionInHomePage ?? false,
      showLeagueStandingsSectionInHomePage: initialData?.showLeagueStandingsSectionInHomePage ?? false,
      isMembershipSubscriptionEnabled: initialData?.isMembershipSubscriptionEnabled ?? false,
      membershipStripeAccountMode: initialData?.membershipStripeAccountMode || 'PLATFORM',
      // Personal profile homepage sections (PERSONAL_PROFILE / HYBRID site types)
      showPublicProfileHeroSection: initialData?.showPublicProfileHeroSection ?? false,
      showProfileWritingsSection: initialData?.showProfileWritingsSection ?? false,
      showProfileAchievementsSection: initialData?.showProfileAchievementsSection ?? false,
      showProfileAffiliationsSection: initialData?.showProfileAffiliationsSection ?? false,
      showProfileMediaDownloadsSection: initialData?.showProfileMediaDownloadsSection ?? false,
      showProfileContactSection: initialData?.showProfileContactSection ?? false,
      showProfileProjectsSection: initialData?.showProfileProjectsSection ?? false,
      showProfileServicesSection: initialData?.showProfileServicesSection ?? false,
      showProfileFamilySection: initialData?.showProfileFamilySection ?? false,
      showProfilePortfolioSection: initialData?.showProfilePortfolioSection ?? false,
      showProfileStatsSection: initialData?.showProfileStatsSection ?? false,
      showProfileBookingSection: initialData?.showProfileBookingSection ?? false,
      // Header menu (null/undefined → form defaults match app null-safe defaults)
      showHeaderHome: initialData?.showHeaderHome ?? true,
      showHeaderAbout: initialData?.showHeaderAbout ?? true,
      showHeaderEvents: initialData?.showHeaderEvents ?? true,
      showHeaderFeatures: initialData?.showHeaderFeatures ?? true,
      showHeaderCalendar: initialData?.showHeaderCalendar ?? true,
      showHeaderGallery: initialData?.showHeaderGallery ?? true,
      showHeaderContact: initialData?.showHeaderContact ?? true,
      showHeaderNews: initialData?.showHeaderNews ?? false,
      showHeaderDownloads: initialData?.showHeaderDownloads ?? false,
      showHeaderLinks: initialData?.showHeaderLinks ?? false,
      showHeaderServices: initialData?.showHeaderServices ?? false,
      showHeaderAchievements: initialData?.showHeaderAchievements ?? false,
      showHeaderAffiliations: initialData?.showHeaderAffiliations ?? false,
      showHeaderAssociateOrBusinessPartners: initialData?.showHeaderAssociateOrBusinessPartners ?? false,
      showHeaderClientTestimonials: initialData?.showHeaderClientTestimonials ?? false,
      showHeaderProjects: initialData?.showHeaderProjects ?? false,
      showHeaderFamily: initialData?.showHeaderFamily ?? false,
      showHeaderBooking: initialData?.showHeaderBooking ?? false,
      showHeaderTournament: initialData?.showHeaderTournament ?? false,
      showHeaderLeagues: initialData?.showHeaderLeagues ?? false,
      showNewsAdvertisements: initialData?.showNewsAdvertisements !== false,
      // Gas station COO module (GAS_STATION site type)
      enableGasStationModule: initialData?.enableGasStationModule ?? false,
      gasAiEngineBaseUrl: initialData?.gasAiEngineBaseUrl || '',
      gasAiEngineApiKeyRef: initialData?.gasAiEngineApiKeyRef || '',
      gasAiEngineWebhookToken: initialData?.gasAiEngineWebhookToken || '',
      gasDailyBriefHourLocal: initialData?.gasDailyBriefHourLocal ?? undefined,
      enableRetailModule: initialData?.enableRetailModule ?? false,
      enableVcard: initialData?.enableVcard ?? false,
      retailAiEngineBaseUrl: initialData?.retailAiEngineBaseUrl || '',
      retailAiEngineApiKeyRef: initialData?.retailAiEngineApiKeyRef || '',
      retailAiEngineWebhookToken: initialData?.retailAiEngineWebhookToken || '',
      retailDailyBriefHourLocal: initialData?.retailDailyBriefHourLocal ?? undefined,
      // Enhanced WhatsApp Integration Fields
      whatsappPhoneNumber: initialData?.whatsappPhoneNumber || '',
      twilioAccountSid: initialData?.twilioAccountSid || '',
      twilioAuthToken: '', // write-only: never prefilled
      twilioWhatsappFrom: (initialData?.twilioWhatsappFrom || '').replace(/^whatsapp:/i, ''),
      whatsappSenderMode: initialData?.whatsappSenderMode || 'PLATFORM',
      enableWhatsappNotifications: initialData?.enableWhatsappNotifications ?? false,
      enableWhatsappMarketing: initialData?.enableWhatsappMarketing ?? false,
      whatsappDefaultTemplate: initialData?.whatsappDefaultTemplate || '',
      whatsappMaxMessagesPerDay: initialData?.whatsappMaxMessagesPerDay || 1000,
      whatsappRateLimit: initialData?.whatsappRateLimit || 10,
      whatsappWebhookUrl: initialData?.whatsappWebhookUrl || '',
      whatsappWebhookToken: initialData?.whatsappWebhookToken || '',
      emailFooterHtmlUrl: initialData?.emailFooterHtmlUrl || '',
      emailHeaderImageUrl: initialData?.emailHeaderImageUrl || '',
      logoImageUrl: initialData?.logoImageUrl || '',
      primaryColor: initialData?.primaryColor || '',
      secondaryColor: initialData?.secondaryColor || '',
      defaultHeroImageUrlsJson: initialData?.defaultHeroImageUrlsJson || '',
      defaultHeroDisplayMode: initialData?.defaultHeroDisplayMode || 'slideshow',
      defaultHeroIncludeWithEvents: initialData?.defaultHeroIncludeWithEvents ?? true,
      defaultHeroMaxDisplayCount: clampHeroMaxDisplayCount(
        initialData?.defaultHeroMaxDisplayCount ?? DEFAULT_MAX_DISPLAY_COUNT
      ),
      displayEventHeroImages: initialData?.displayEventHeroImages ?? true,
      phoneNumber: initialData?.phoneNumber || '',
      email: initialData?.email || '',
      addressLine1: initialData?.addressLine1 || '',
      addressLine2: initialData?.addressLine2 || '',
      city: initialData?.city || '',
      stateProvince: initialData?.stateProvince || '',
      zipCode: initialData?.zipCode || '',
      country: initialData?.country || '',
      tenantName: initialData?.tenantName || '',
      whatsappUrl: initialData?.whatsappUrl || '',
      facebookUrl: initialData?.facebookUrl || '',
      instagramUrl: initialData?.instagramUrl || '',
      twitterUrl: initialData?.twitterUrl || '',
      linkedinUrl: initialData?.linkedinUrl || '',
      youtubeUrl: initialData?.youtubeUrl || '',
      tiktokUrl: initialData?.tiktokUrl || '',
      registrarNotes: initialData?.registrarNotes || ''
    }
  });

  // Sync hero slides + form field after useForm (setValue is not available before this)
  useEffect(() => {
    const slides = parseTenantDefaultHeroSlides(initialData);
    setHeroSlides(slides);
    setValue('defaultHeroImageUrlsJson', serializeDefaultHeroSlides(slides));
  }, [initialData?.id, initialData?.defaultHeroImageUrlsJson, initialData?.defaultHeroImageUrls, setValue]);

  // Get settings ID from prop or initialData (for edit mode)
  const settingsId = propSettingsId || initialData?.id;

  register('displayEventHeroImages');
  register('defaultHeroDisplayMode');
  register('defaultHeroIncludeWithEvents');
  register('defaultHeroMaxDisplayCount');
  register('defaultHeroImageUrlsJson');

  // Watch form values for real-time updates
  const watchedValues = watch();
  const displayEventHeroImages = watch('displayEventHeroImages');
  const emailFooterHtmlUrl = watch('emailFooterHtmlUrl');
  const emailHeaderImageUrl = watch('emailHeaderImageUrl');
  const logoImageUrl = watch('logoImageUrl');
  const primaryColor = watch('primaryColor');
  const secondaryColor = watch('secondaryColor');
  /** Row’s tenant — must match upload proxy X-Tenant-ID when editing non-default tenant in super-admin. */
  const tenantIdForUpload =
    watch('tenantId')?.trim() || initialData?.tenantId?.trim() || undefined;

  // Handle form submission
  const validateAdsensePlacementFields = (fields: AdsensePlacementFields): boolean => {
    const nextErrors = collectAdsensePlacementFieldErrors(fields);
    setAdsensePlacementErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const showIntegrationSaveValidationError = (summary: string, details: string[]) => {
    setFormSaveValidationDialog({ message: summary, details });
  };

  const handleAdsensePlacementBlur = (regionId: AdsenseRegionId) => {
    const result = validateAdsenseSlotId(adsensePlacements[regionId]);
    setAdsensePlacementErrors((prev) => {
      const next = { ...prev };
      if (result === true) {
        delete next[regionId];
      } else {
        next[regionId] = result;
      }
      return next;
    });
  };

  const onFormSubmit = async (data: TenantSettingsFormDTO) => {
    try {
      const whatsappValidation = validateWhatsappIntegrationForSave({
        enableWhatsappIntegration: data.enableWhatsappIntegration,
        whatsappSenderMode: data.whatsappSenderMode,
        twilioWhatsappFrom: data.twilioWhatsappFrom,
        twilioAccountSid: data.twilioAccountSid,
        twilioAuthToken: data.twilioAuthToken,
        twilioAuthTokenSet: initialData?.twilioAuthTokenSet,
        removeSavedToken: removeSavedTwilioToken,
      });
      if (!whatsappValidation.valid) {
        selectTab('integrations');
        for (const [field, message] of Object.entries(whatsappValidation.fieldErrors)) {
          setError(field as WhatsappIntegrationField, { type: 'manual', message });
        }
        showIntegrationSaveValidationError(whatsappValidation.summary, whatsappValidation.details);
        return;
      }

      const adsenseValidation = validateGoogleAdsenseForSave(
        Boolean(data.enableGoogleAdsense),
        data.googleAdsensePublisherId,
        adsensePlacements
      );
      if (!adsenseValidation.valid) {
        selectTab('integrations');
        if (adsenseValidation.field === 'googleAdsensePublisherId') {
          setError('googleAdsensePublisherId', {
            type: 'manual',
            message: adsenseValidation.details[0] ?? adsenseValidation.summary,
          });
          setAdsensePlacementsFormError('');
        } else {
          validateAdsensePlacementFields(adsensePlacements);
          setAdsensePlacementsFormError(adsenseValidation.summary);
        }
        showIntegrationSaveValidationError(adsenseValidation.summary, adsenseValidation.details);
        return;
      }

      const placementsJson = serializeAdsensePlacementFields(adsensePlacements);
      if (placementsJson.length > 8192) {
        selectTab('integrations');
        setAdsensePlacementsFormError('Combined placements exceed the maximum allowed size.');
        showIntegrationSaveValidationError('Ad placement configuration is too large.', [
          'Remove unused slot IDs or shorten values, then try again.',
        ]);
        return;
      }
      setAdsensePlacementsFormError('');

      data.defaultHeroImageUrlsJson = serializeDefaultHeroSlides(heroSlides);
      data.defaultHeroMaxDisplayCount = clampHeroMaxDisplayCount(
        data.defaultHeroMaxDisplayCount ?? DEFAULT_MAX_DISPLAY_COUNT
      );
      data.googleAdsensePlacementsJson = placementsJson;
      if (!data.enableGoogleAdsense) {
        data.googleAdsensePublisherId = '';
        data.googleAdsensePlacementsJson = '';
      }
      // The auth token is write-only: send it only when typed (replace) or when removal is ticked ('').
      // Leaving it out keeps the saved, encrypted token. Turning WhatsApp off keeps the credentials.
      if (removeSavedTwilioToken) {
        data.twilioAuthToken = '';
      } else if (!data.twilioAuthToken?.trim()) {
        delete data.twilioAuthToken;
      } else {
        data.twilioAuthToken = data.twilioAuthToken.trim();
      }
      if (data.twilioWhatsappFrom !== undefined) {
        const from = data.twilioWhatsappFrom.trim().replace(/^whatsapp:/i, '');
        data.twilioWhatsappFrom = from ? `whatsapp:${from}` : '';
      }
      if (mode === 'create' && !data.organizationId) {
        setError('organizationId', { type: 'manual', message: 'Choose an existing organization.' });
        selectTab('general');
        return;
      }
      await onSubmit(data);
    } catch (error) {
      console.error('Form submission error:', error);
      throw error;
    }
  };

  // Process email footer HTML upload
  const processFooterHtmlUpload = async (file: File): Promise<boolean> => {
    if (!file || !settingsId) return false;

    setUploadingFooterHtml(true);
    setFooterHtmlUploadStatus('uploading');
    setFooterHtmlUploadMessage('Uploading email footer HTML file...');

    try {
      const result = await uploadEmailFooterHtmlClient(await stageFileIfLarge(file, tenantIdForUpload), tenantIdForUpload);

      setValue('emailFooterHtmlUrl', result.url);

      // Automatically update the settings with the new URL
      if (settingsId) {
        await patchTenantSetting(settingsId, {
          emailFooterHtmlUrl: result.url,
        });
      }

      setFooterHtmlUploadStatus('success');
      setFooterHtmlUploadMessage('Email footer HTML uploaded and saved successfully!');

      // Auto-close success dialog after 2 seconds
      setTimeout(() => {
        setFooterHtmlUploadStatus('idle');
        setFooterHtmlUploadMessage('');
      }, 2000);
      return true;
    } catch (err: any) {
      setFooterHtmlUploadStatus('error');
      setFooterHtmlUploadMessage(err.message || 'Failed to upload email footer HTML');
      return false;
    } finally {
      setUploadingFooterHtml(false);
      if (footerHtmlFileInputRef.current) {
        footerHtmlFileInputRef.current.value = '';
      }
    }
  };

  // Process email header image upload
  const processHeaderImageUpload = async (file: File) => {
    if (!file || !settingsId) return;

    setUploadingHeaderImage(true);
    setHeaderImageUploadStatus('uploading');
    setHeaderImageUploadMessage('Uploading email header image...');

    try {
      const result = await uploadEmailHeaderImageClient(await stageFileIfLarge(file, tenantIdForUpload), tenantIdForUpload);

      setValue('emailHeaderImageUrl', result.url);

      // Automatically update the settings with the new URL
      if (settingsId) {
        await patchTenantSetting(settingsId, {
          emailHeaderImageUrl: result.url,
        });
      }

      setHeaderImageUploadStatus('success');
      setHeaderImageUploadMessage('Email header image uploaded and saved successfully!');

      // Auto-close success dialog after 2 seconds
      setTimeout(() => {
        setHeaderImageUploadStatus('idle');
        setHeaderImageUploadMessage('');
      }, 2000);
    } catch (err: any) {
      setHeaderImageUploadStatus('error');
      setHeaderImageUploadMessage(err.message || 'Failed to upload email header image');
    } finally {
      setUploadingHeaderImage(false);
      if (headerImageFileInputRef.current) {
        headerImageFileInputRef.current.value = '';
      }
    }
  };

  // Process tenant logo upload
  const processLogoUpload = async (file: File) => {
    if (!file || !settingsId) return;

    setUploadingLogo(true);
    setLogoUploadStatus('uploading');
    setLogoUploadMessage('Uploading logo image...');

    try {
      const result = await uploadTenantLogoClient(await stageFileIfLarge(file, tenantIdForUpload), tenantIdForUpload);

      setValue('logoImageUrl', result.url);

      // Automatically update the settings with the new URL
      if (settingsId) {
        await patchTenantSetting(settingsId, {
          logoImageUrl: result.url,
        });
      }

      setLogoUploadStatus('success');
      setLogoUploadMessage('Logo image uploaded and saved successfully!');

      // Auto-close success dialog after 2 seconds
      setTimeout(() => {
        setLogoUploadStatus('idle');
        setLogoUploadMessage('');
      }, 2000);
    } catch (err: any) {
      setLogoUploadStatus('error');
      setLogoUploadMessage(err.message || 'Failed to upload logo image');
    } finally {
      setUploadingLogo(false);
      if (logoFileInputRef.current) {
        logoFileInputRef.current.value = '';
      }
    }
  };

  // Footer HTML upload handlers
  const handleFooterHtmlUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await processFooterHtmlUpload(file);
    }
  };

  const handleFooterHtmlDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!uploadingFooterHtml && settingsId) {
      setIsDraggingFooterHtml(true);
    }
  };

  const handleFooterHtmlDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFooterHtml(false);
  };

  const handleFooterHtmlDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFooterHtml(false);

    if (uploadingFooterHtml || !settingsId) return;

    const file = e.dataTransfer.files?.[0];
    if (file && (file.type === 'text/html' || file.name.endsWith('.html'))) {
      await processFooterHtmlUpload(file);
    } else {
      setFooterHtmlUploadStatus('error');
      setFooterHtmlUploadMessage('Please drop a valid HTML file');
    }
  };

  // Header image upload handlers
  const handleHeaderImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await processHeaderImageUpload(file);
    }
  };

  const handleHeaderImageDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!uploadingHeaderImage && settingsId) {
      setIsDraggingHeaderImage(true);
    }
  };

  const handleHeaderImageDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingHeaderImage(false);
  };

  const handleHeaderImageDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingHeaderImage(false);

    if (uploadingHeaderImage || !settingsId) return;

    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      await processHeaderImageUpload(file);
    } else {
      setHeaderImageUploadStatus('error');
      setHeaderImageUploadMessage('Please drop a valid image file');
    }
  };

  // Logo upload handlers
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await processLogoUpload(file);
    }
  };

  const handleLogoDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!uploadingLogo && settingsId) {
      setIsDraggingLogo(true);
    }
  };

  const handleLogoDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingLogo(false);
  };

  const handleLogoDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingLogo(false);

    if (uploadingLogo || !settingsId) return;

    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      await processLogoUpload(file);
    } else {
      setLogoUploadStatus('error');
      setLogoUploadMessage('Please drop a valid image file');
    }
  };

  // Remove handlers
  const handleRemoveFooterHtml = async () => {
    if (!settingsId) return;
    setValue('emailFooterHtmlUrl', '');
    setFooterHtmlUploadStatus('uploading');
    setFooterHtmlUploadMessage('Removing email footer HTML...');
    try {
      await patchTenantSetting(settingsId, {
        emailFooterHtmlUrl: '',
      });
      setFooterHtmlUploadStatus('success');
      setFooterHtmlUploadMessage('Email footer HTML removed successfully!');
      setTimeout(() => {
        setFooterHtmlUploadStatus('idle');
        setFooterHtmlUploadMessage('');
      }, 2000);
    } catch (err: any) {
      setFooterHtmlUploadStatus('error');
      setFooterHtmlUploadMessage(err.message || 'Failed to remove email footer HTML');
    }
  };

  const handleRemoveLogo = async () => {
    if (!settingsId) return;
    setValue('logoImageUrl', '');
    setLogoUploadStatus('uploading');
    setLogoUploadMessage('Removing logo image...');
    try {
      await patchTenantSetting(settingsId, {
        logoImageUrl: '',
      });
      setLogoUploadStatus('success');
      setLogoUploadMessage('Logo image removed successfully!');
      setTimeout(() => {
        setLogoUploadStatus('idle');
        setLogoUploadMessage('');
      }, 2000);
    } catch (err: any) {
      setLogoUploadStatus('error');
      setLogoUploadMessage(err.message || 'Failed to remove logo image');
    }
  };

  const handleRemoveHeaderImage = async () => {
    if (!settingsId) return;
    setValue('emailHeaderImageUrl', '');
    setHeaderImageUploadStatus('uploading');
    setHeaderImageUploadMessage('Removing email header image...');
    try {
      await patchTenantSetting(settingsId, {
        emailHeaderImageUrl: '',
      });
      setHeaderImageUploadStatus('success');
      setHeaderImageUploadMessage('Email header image removed successfully!');
      setTimeout(() => {
        setHeaderImageUploadStatus('idle');
        setHeaderImageUploadMessage('');
      }, 2000);
    } catch (err: any) {
      setHeaderImageUploadStatus('error');
      setHeaderImageUploadMessage(err.message || 'Failed to remove email header image');
    }
  };

  // Toggle switch component
  const ToggleSwitch = ({
    name,
    label,
    description,
    checked,
    onChange,
  }: {
    name: string;
    label: string;
    description?: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
  }) => (
    <div className="flex items-start justify-between gap-4">
      <div className="flex-1 min-w-0">
        <label
          htmlFor={`toggle-${name}`}
          className="block text-sm font-semibold text-slate-900 cursor-pointer leading-snug"
        >
          {label}
        </label>
        {description && (
          <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">{description}</p>
        )}
      </div>
      <div className="flex items-center gap-2 flex-shrink-0 pt-0.5">
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide border ${
            checked
              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
              : 'bg-white text-slate-600 border-slate-300'
          }`}
          aria-hidden="true"
        >
          {checked ? 'On' : 'Off'}
        </span>
        <button
          id={`toggle-${name}`}
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={label}
          onClick={() => onChange(!checked)}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
            checked ? 'bg-emerald-600' : 'bg-slate-300'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
              checked ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>
    </div>
  );

  const ToggleCard = ({
    toneIndex = 0,
    toneClass,
    name,
    label,
    description,
    checked,
    onChange,
  }: {
    toneIndex?: number;
    toneClass?: string;
    name: string;
    label: string;
    description?: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
  }) => (
    <div
      className={`rounded-xl border-2 p-4 shadow-sm transition-shadow duration-200 motion-safe:hover:shadow-md ${
        toneClass ?? TOGGLE_CARD_TONES[toneIndex % TOGGLE_CARD_TONES.length]
      } ${checked ? 'ring-1 ring-emerald-300/70' : ''}`}
    >
      <ToggleSwitch
        name={name}
        label={label}
        description={description}
        checked={checked}
        onChange={onChange}
      />
    </div>
  );

  // Tab navigation with colorful icons (order matches TenantSettingsViewClient)
  const tabs = [
    { 
      id: 'general', 
      label: 'General', 
      icon: 'cog', 
      color: 'blue',
      svgPath: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z'
    },
    { 
      id: 'integrations', 
      label: 'Integrations', 
      icon: 'code', 
      color: 'green',
      svgPath: 'M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4'
    },
    { 
      id: 'limits', 
      label: 'Limits', 
      icon: 'chart', 
      color: 'purple',
      svgPath: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z'
    },
    {
      id: 'homepageHero',
      label: 'Homepage Hero',
      icon: 'image',
      color: 'teal',
      svgPath:
        'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z',
    },
    { 
      id: 'customization', 
      label: 'Customization', 
      icon: 'paint', 
      color: 'orange',
      svgPath: 'M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01'
    },
  ];

  return (
    <div className="rounded-2xl border-2 border-slate-200 bg-white/95 shadow-sm p-4 sm:p-6">
      {/* Tab Navigation */}
      <div className="mb-6 pb-4 border-b-2 border-slate-100">
        <nav className="flex flex-wrap gap-2.5 w-full" aria-label="Settings sections" role="tablist">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            const getColorClasses = (color: string) => {
              if (color === 'blue') {
                return {
                  active: 'bg-blue-100 text-blue-700 border-blue-500 shadow-sm ring-1 ring-blue-200',
                  inactive: 'bg-blue-50/70 text-blue-700 border-blue-200/70 hover:bg-blue-100 hover:border-blue-300',
                  iconBgActive: 'bg-blue-200',
                  iconBgInactive: 'bg-white/90',
                  iconTextActive: 'text-blue-700',
                  iconTextInactive: 'text-blue-600',
                  textActive: 'text-blue-900',
                  textInactive: 'text-blue-800',
                };
              } else if (color === 'green') {
                return {
                  active: 'bg-green-100 text-green-700 border-green-500 shadow-sm ring-1 ring-green-200',
                  inactive: 'bg-green-50/70 text-green-700 border-green-200/70 hover:bg-green-100 hover:border-green-300',
                  iconBgActive: 'bg-green-200',
                  iconBgInactive: 'bg-white/90',
                  iconTextActive: 'text-green-700',
                  iconTextInactive: 'text-green-600',
                  textActive: 'text-green-900',
                  textInactive: 'text-green-800',
                };
              } else if (color === 'purple') {
                return {
                  active: 'bg-purple-100 text-purple-700 border-purple-500 shadow-sm ring-1 ring-purple-200',
                  inactive: 'bg-purple-50/70 text-purple-700 border-purple-200/70 hover:bg-purple-100 hover:border-purple-300',
                  iconBgActive: 'bg-purple-200',
                  iconBgInactive: 'bg-white/90',
                  iconTextActive: 'text-purple-700',
                  iconTextInactive: 'text-purple-600',
                  textActive: 'text-purple-900',
                  textInactive: 'text-purple-800',
                };
              } else if (color === 'teal') {
                return {
                  active: 'bg-teal-100 text-teal-700 border-teal-500 shadow-sm ring-1 ring-teal-200',
                  inactive: 'bg-teal-50/70 text-teal-700 border-teal-200/70 hover:bg-teal-100 hover:border-teal-300',
                  iconBgActive: 'bg-teal-200',
                  iconBgInactive: 'bg-white/90',
                  iconTextActive: 'text-teal-700',
                  iconTextInactive: 'text-teal-600',
                  textActive: 'text-teal-900',
                  textInactive: 'text-teal-800',
                };
              } else {
                return {
                  active: 'bg-orange-100 text-orange-700 border-orange-500 shadow-sm ring-1 ring-orange-200',
                  inactive: 'bg-orange-50/70 text-orange-700 border-orange-200/70 hover:bg-orange-100 hover:border-orange-300',
                  iconBgActive: 'bg-orange-200',
                  iconBgInactive: 'bg-white/90',
                  iconTextActive: 'text-orange-700',
                  iconTextInactive: 'text-orange-600',
                  textActive: 'text-orange-900',
                  textInactive: 'text-orange-800',
                };
              }
            };
            const colors = getColorClasses(tab.color);
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => selectTab(tab.id as TenantSettingsTab)}
                className={`py-2.5 px-3 sm:px-4 border-2 font-semibold text-sm sm:text-base flex items-center gap-3 rounded-xl transition-all duration-200 cursor-pointer flex-[1_1_calc(50%-0.35rem)] lg:flex-[1_1_0%] min-w-[9.5rem] max-w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
                  isActive ? colors.active : colors.inactive
                }`}
              >
                <div className={`flex-shrink-0 w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shadow-sm transition-colors duration-200 ${
                  isActive ? colors.iconBgActive : colors.iconBgInactive
                }`}>
                  <svg className={`w-6 h-6 ${isActive ? colors.iconTextActive : colors.iconTextInactive}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={tab.svgPath} />
                  </svg>
                </div>
                <span className={`truncate ${isActive ? colors.textActive : colors.textInactive}`}>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-6">
        {/* General Settings Tab */}
        {activeTab === 'general' && (
          <div className="space-y-6">
            <AdminViewSectionCard
              title="Identity & access"
              subtitle="Organization, site type, repository, contact, and registration"
              tone={ADMIN_VIEW_TONES.indigo}
              icon={
                <SectionSvgIcon
                  d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                  d2="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                />
              }
            >
              <AdminViewSubsection title="Organization & subscription" tone={ADMIN_VIEW_TONES.emerald}>
                <div className="space-y-4">
                  {mode === 'edit' && (
                    <TenantSubscriptionPanel
                      editable={canEditRepositoryUrl}
                      organization={
                        initialData?.tenantOrganization ||
                        availableOrganizations.find((org) => (org.websiteTenantIds || []).includes(initialData?.tenantId || '')) ||
                        null
                      }
                    />
                  )}

                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-950">
                    {canEditRepositoryUrl ? (
                      <>
                        Organization description, organization address, and website URL are managed under{' '}
                        <Link
                          href="/admin/tenant-management/organizations"
                          className="font-semibold text-emerald-800 underline hover:text-emerald-950"
                        >
                          Tenant Organizations → Edit
                        </Link>
                        .
                      </>
                    ) : (
                      'Organization description, organization address, website URL, and subscription are managed by a platform super admin.'
                    )}
                  </div>
                </div>
              </AdminViewSubsection>

              <AdminViewSubsection title="Core identity & repository" tone={ADMIN_VIEW_TONES.violet}>
                <div className="space-y-5">
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-2" htmlFor="siteType">
                      Site type *
                    </label>
              <select
                id="siteType"
                {...register('siteType', { required: 'Site type is required.' })}
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
              >
                {siteTypeChoices.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {watch('siteType') ? (
                <p className="mt-1 text-sm text-gray-500">
                  {siteTypeChoices.find((option) => option.value === watch('siteType'))?.hint}
                </p>
              ) : null}
              {errors.siteType && (
                <p className="mt-1 text-sm text-red-600">{errors.siteType.message}</p>
              )}
            </div>

            {/* Tenant Selection (for create mode) */}
            {mode === 'create' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2" htmlFor="organizationId">
                    Organization *
                  </label>
                  <input type="hidden" {...register('organizationId', { required: 'Choose an existing organization.', valueAsNumber: true })} />
                  <TenantOrganizationSearchSelect
                    value={watch('organizationId') ? String(watch('organizationId')) : ''}
                    onChange={(organizationId) =>
                      setValue('organizationId', Number(organizationId), { shouldValidate: true, shouldDirty: true })
                    }
                    initialOrganizations={availableOrganizations}
                    error={errors.organizationId?.message}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2" htmlFor="tenantId">
                    Website tenant ID *
                  </label>
                  <input
                    id="tenantId"
                    type="text"
                    {...register('tenantId', {
                      required: 'Enter the website tenant id.',
                      pattern: {
                        value: /^[a-z0-9]+(?:_[a-z0-9]+)*$/,
                        message: 'Use lowercase letters, numbers, and underscores.',
                      },
                    })}
                    className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base font-mono"
                    placeholder="example_school_1"
                  />
                  {errors.tenantId && (
                    <p className="mt-1 text-sm text-red-600">{errors.tenantId.message}</p>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-2" htmlFor="repositoryUrl">
                Repository URL
              </label>
              <input
                id="repositoryUrl"
                type="url"
                readOnly={!canEditRepositoryUrl}
                {...register('repositoryUrl', {
                  maxLength: {
                    value: 1024,
                    message: 'Repository URL must be 1024 characters or less',
                  },
                })}
                className={`mt-1 block w-full border rounded-xl px-4 py-3 text-base ${
                  canEditRepositoryUrl
                    ? 'border-gray-400 bg-white focus:border-blue-500 focus:ring-blue-500'
                    : 'border-gray-300 bg-gray-50 text-gray-700'
                }`}
                placeholder={canEditRepositoryUrl ? 'https://github.com/org/project.git' : ''}
              />
              <p className="mt-1 text-xs text-gray-500">
                {canEditRepositoryUrl
                  ? 'Git repository for this tenant. Leave empty when the tenant has no dedicated repository. Only a platform super admin can change this.'
                  : 'Repository URL can be changed only by a platform super admin.'}
              </p>
              {errors.repositoryUrl && (
                    <p className="mt-1 text-sm text-red-600">{errors.repositoryUrl.message}</p>
                  )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2" htmlFor="repositoryProjectFolder">
                Repository project folder
              </label>
              <input
                id="repositoryProjectFolder"
                type="text"
                readOnly={!canEditRepositoryUrl}
                {...register('repositoryProjectFolder', {
                  maxLength: {
                    value: 1024,
                    message: 'Repository project folder must be 1024 characters or less',
                  },
                })}
                className={`mt-1 block w-full border rounded-xl px-4 py-3 text-base font-mono ${
                  canEditRepositoryUrl
                    ? 'border-gray-400 bg-white focus:border-blue-500 focus:ring-blue-500'
                    : 'border-gray-300 bg-gray-50 text-gray-700'
                }`}
                placeholder={canEditRepositoryUrl ? 'F:\\project_workspace\\adwiise-agent-batch-jobs' : ''}
              />
              <p className="mt-1 text-xs text-gray-500">
                {canEditRepositoryUrl
                  ? 'Full local path or folder name. Leave empty when no local checkout is known. Only a platform super admin can change this.'
                  : 'Repository project folder can be changed only by a platform super admin.'}
              </p>
              {errors.repositoryProjectFolder && (
                <p className="mt-1 text-sm text-red-600">{errors.repositoryProjectFolder.message}</p>
              )}
            </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-2" htmlFor="registrarNotes">
                Registrar details
              </label>
              <textarea
                id="registrarNotes"
                rows={5}
                {...register('registrarNotes')}
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                placeholder={REGISTRAR_NOTES_PROMPT}
              />
              <p className="mt-1 text-xs text-slate-600">{REGISTRAR_NOTES_PROMPT}</p>
            </div>
                </div>
              </AdminViewSubsection>

            {/* Contact Information Section */}
            <AdminViewSubsection title="Contact & social" tone={ADMIN_VIEW_TONES.sky}>
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-2">
                  Email
                </label>
                <input
                  type="email"
                  {...register('email', {
                    pattern: {
                      value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                      message: 'Invalid email address'
                    }
                  })}
                  className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                  placeholder="contact@example.com"
                />
                {errors.email && (
                  <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Phone Number
                </label>
                <input
                  type="tel"
                  {...register('phoneNumber', {
                    maxLength: {
                      value: 50,
                      message: 'Phone number must be 50 characters or less'
                    }
                  })}
                  className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                  placeholder="+1 (555) 123-4567"
                />
                {errors.phoneNumber && (
                  <p className="mt-1 text-sm text-red-600">{errors.phoneNumber.message}</p>
                )}
              </div>
                </div>

              <div className="rounded-xl border-2 border-indigo-200/80 bg-indigo-50/40 p-4 sm:p-5 space-y-4">
                <div>
                  <h5 className="text-xs font-bold uppercase tracking-wider text-indigo-900">Address</h5>
                  <p className="mt-1 text-xs text-slate-600">
                    Postal address for this tenant ID. The organization&apos;s own address is edited on the organization.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2" htmlFor="addressLine1">
                    Address line 1
                  </label>
                  <input
                    id="addressLine1"
                    type="text"
                    {...register('addressLine1', {
                      maxLength: {
                        value: 255,
                        message: 'Address line 1 must be 255 characters or less'
                      }
                    })}
                    className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                    placeholder="123 Main Street"
                  />
                  {errors.addressLine1 && (
                    <p className="mt-1 text-sm text-red-600">{errors.addressLine1.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2" htmlFor="addressLine2">
                    Address line 2
                  </label>
                  <input
                    id="addressLine2"
                    type="text"
                    {...register('addressLine2', {
                      maxLength: {
                        value: 255,
                        message: 'Address line 2 must be 255 characters or less'
                      }
                    })}
                    className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                    placeholder="Suite, unit, building (optional)"
                  />
                  {errors.addressLine2 && (
                    <p className="mt-1 text-sm text-red-600">{errors.addressLine2.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2" htmlFor="city">
                    City
                  </label>
                  <input
                    id="city"
                    type="text"
                    {...register('city', {
                      maxLength: {
                        value: 255,
                        message: 'City must be 255 characters or less'
                      }
                    })}
                    className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                    placeholder="City"
                  />
                  {errors.city && (
                    <p className="mt-1 text-sm text-red-600">{errors.city.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2" htmlFor="stateProvince">
                    State / province
                  </label>
                  <input
                    id="stateProvince"
                    type="text"
                    {...register('stateProvince', {
                      maxLength: {
                        value: 255,
                        message: 'State / province must be 255 characters or less'
                      }
                    })}
                    className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                    placeholder="State, province, or region"
                  />
                  {errors.stateProvince && (
                    <p className="mt-1 text-sm text-red-600">{errors.stateProvince.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2" htmlFor="zipCode">
                    ZIP / postal code
                  </label>
                  <input
                    id="zipCode"
                    type="text"
                    {...register('zipCode', {
                      maxLength: {
                        value: 20,
                        message: 'ZIP / postal code must be 20 characters or less'
                      }
                    })}
                    className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                    placeholder="ZIP or postal code"
                  />
                  {errors.zipCode && (
                    <p className="mt-1 text-sm text-red-600">{errors.zipCode.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2" htmlFor="country">
                    Country
                  </label>
                  <input
                    id="country"
                    type="text"
                    {...register('country', {
                      maxLength: {
                        value: 100,
                        message: 'Country must be 100 characters or less'
                      }
                    })}
                    className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                    placeholder="Country"
                  />
                  {errors.country && (
                    <p className="mt-1 text-sm text-red-600">{errors.country.message}</p>
                  )}
                </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2" htmlFor="tenantName">
                  Tenant name
                </label>
                <input
                  id="tenantName"
                  type="text"
                  {...register('tenantName', {
                    maxLength: {
                      value: 255,
                      message: 'Tenant name must be 255 characters or less'
                    }
                  })}
                  className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                  placeholder="Public name for this tenant"
                />
                {errors.tenantName && (
                  <p className="mt-1 text-sm text-red-600">{errors.tenantName.message}</p>
                )}
              </div>

              <SocialUrlInputs register={register} errors={errors} values={watchedValues} />
              </div>
            </AdminViewSubsection>

            {/* Site feature switches: platform super admin only (src/lib/tenantFeatureSwitches.ts) */}
            {canEditRepositoryUrl && (
              <AdminViewSubsection title="Site feature switches (super admin only)" tone={ADMIN_VIEW_TONES.amber}>
                <div className="space-y-4">
                  <p className="text-sm text-slate-600">
                    Turn public site features on or off for this tenant ID. Only platform super admins see and change
                    these. Live sites pick up a change on the next page load.
                  </p>
                  {mode === 'edit' && !backendHasSiteFeatureSwitches(initialData as Record<string, unknown> | undefined) ? (
                    <div className="bg-amber-50 border-2 border-amber-200 rounded-xl p-4 text-sm text-amber-900">
                      The backend does not return these switches yet. Add the tenant_settings columns
                      facility_rentals_enabled and guest_checkout_enabled and deploy the backend, then reload this page.
                      Until then the sites use their environment settings.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <ToggleCard
                        toneClass="border-amber-200 bg-amber-50/70"
                        name="facilityRentalsEnabled"
                        label="Facility Rentals"
                        description="Shows the Facility Rentals page and its menu link on this tenant's own website (/facilities). The hub booking link /t/<tenant ID>/facilities does not need this switch: it is on for every tenant with at least one active public space."
                        checked={watchedValues.facilityRentalsEnabled ?? false}
                        onChange={(checked) => setValue('facilityRentalsEnabled', checked)}
                      />
                      <ToggleCard
                        toneClass="border-orange-200 bg-orange-50/70"
                        name="guestCheckoutEnabled"
                        label="Guest ticket checkout"
                        description="Visitors can buy event tickets by card without signing in. Turn off to require sign-in for ticket checkout. Donations stay public and membership always needs sign-in."
                        checked={watchedValues.guestCheckoutEnabled ?? true}
                        onChange={(checked) => setValue('guestCheckoutEnabled', checked)}
                      />
                    </div>
                  )}
                </div>
              </AdminViewSubsection>
            )}

            {/* User & Guest Registration Settings */}
            <AdminViewSubsection title="Registration & guest access" tone={ADMIN_VIEW_TONES.teal}>
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <ToggleCard
                    toneClass="border-teal-200 bg-teal-50/60"
                    name="allowUserRegistration"
                    label="Allow User Registration"
                    description="Enable users to register themselves on the platform"
                    checked={watchedValues.allowUserRegistration || false}
                    onChange={(checked) => setValue('allowUserRegistration', checked)}
                  />
                  <ToggleCard
                    toneClass="border-cyan-200 bg-cyan-50/60"
                    name="requireAdminApproval"
                    label="Require Admin Approval"
                    description="New user registrations must be approved by an admin"
                    checked={watchedValues.requireAdminApproval || false}
                    onChange={(checked) => setValue('requireAdminApproval', checked)}
                  />
                  <ToggleCard
                    toneClass="border-emerald-200 bg-emerald-50/60"
                    name="enableGuestRegistration"
                    label="Enable Guest Registration"
                    description="Allow attendees to bring guests to events"
                    checked={watchedValues.enableGuestRegistration || false}
                    onChange={(checked) => setValue('enableGuestRegistration', checked)}
                  />
                  <div className="space-y-2">
                    <ToggleCard
                      toneClass="border-teal-200 bg-teal-50/60"
                      name="enableVcard"
                      label="Enable Save Contact (vCard)"
                      description="Master switch to show the Save Contact (.vcf) download and QR code on the public website"
                      checked={watchedValues.enableVcard || false}
                      onChange={(checked) => setValue('enableVcard', checked)}
                    />
                    {watchedValues.enableVcard && (
                      <div className="px-4 py-2 rounded-xl border border-teal-200 bg-teal-50/40 text-xs text-teal-900 flex items-center justify-between gap-2">
                        <span>Configure contact card details, QR code, or upload a custom .vcf file.</span>
                        <Link
                          href="/admin/tenant-vcards"
                          className="font-semibold text-teal-700 underline hover:text-teal-900 whitespace-nowrap"
                        >
                          Manage vCards →
                        </Link>
                      </div>
                    )}
                  </div>
                  <div className="rounded-xl border-2 border-sky-200 bg-sky-50/50 p-4 shadow-sm">
                    <label className="block text-sm font-semibold text-slate-900 mb-2">
                      Max Guests Per Attendee
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      {...register('maxGuestsPerAttendee', {
                        min: { value: 0, message: 'Must be at least 0' },
                        max: { value: 20, message: 'Must be at most 20' }
                      })}
                      className="mt-1 block w-full border border-slate-400 bg-white rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                    />
                    {errors.maxGuestsPerAttendee && (
                      <p className="mt-1 text-sm text-red-600">{errors.maxGuestsPerAttendee.message}</p>
                    )}
                  </div>
                </div>
              </div>
            </AdminViewSubsection>
            </AdminViewSectionCard>

            {/* Homepage Display Settings */}
            <AdminViewSectionCard
              title="Homepage display"
              subtitle="Control which sections are displayed on the homepage"
              tone={ADMIN_VIEW_TONES.fuchsia}
              icon={
                <SectionSvgIcon d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
              }
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <ToggleCard
                  toneIndex={0}
                  name="showEventsSectionInHomePage"
                  label="Show Events Section"
                  description="Display the events section on the homepage"
                  checked={watchedValues.showEventsSectionInHomePage || false}
                  onChange={(checked) => setValue('showEventsSectionInHomePage', checked)}
                />
                <ToggleCard
                  toneIndex={1}
                  name="showTeamMembersSectionInHomePage"
                  label="Show Team Members Section"
                  description="Display the team members section on the homepage"
                  checked={watchedValues.showTeamMembersSectionInHomePage || false}
                  onChange={(checked) => setValue('showTeamMembersSectionInHomePage', checked)}
                />
                <ToggleCard
                  toneIndex={2}
                  name="showSponsorsSectionInHomePage"
                  label="Show Sponsors Section"
                  description="Display the sponsors section on the homepage"
                  checked={watchedValues.showSponsorsSectionInHomePage || false}
                  onChange={(checked) => setValue('showSponsorsSectionInHomePage', checked)}
                />
                <ToggleCard
                  toneIndex={3}
                  name="showAssociateOrBusinessPartnersSectionInHomePage"
                  label="Show Associates or Business Partners on homepage"
                  description="Display partners, referrals, vendors, and business partners on the homepage"
                  checked={watchedValues.showAssociateOrBusinessPartnersSectionInHomePage || false}
                  onChange={(checked) => setValue('showAssociateOrBusinessPartnersSectionInHomePage', checked)}
                />
                <ToggleCard
                  toneIndex={4}
                  name="showLeagueStandingsSectionInHomePage"
                  label="League standings on homepage"
                  description="Shows each league marked for the homepage. While this is off, the site keeps the table built from recent results."
                  checked={watchedValues.showLeagueStandingsSectionInHomePage || false}
                  onChange={(checked) => setValue('showLeagueStandingsSectionInHomePage', checked)}
                />
                <ToggleCard
                  toneIndex={5}
                  name="isMembershipSubscriptionEnabled"
                  label="Enable Membership Subscription"
                  description="Members pay a recurring fee by card. Choose the Stripe account on the Integrations tab."
                  checked={watchedValues.isMembershipSubscriptionEnabled || false}
                  onChange={(checked) => setValue('isMembershipSubscriptionEnabled', checked)}
                />
              </div>
            </AdminViewSectionCard>

            {/* Header menu visibility */}
            <AdminViewSectionCard
              title="Header menu"
              subtitle="Navigation items shown in the top site header"
              tone={ADMIN_VIEW_TONES.sky}
              icon={
                <SectionSvgIcon d="M4 6h16M4 12h16M4 18h16" />
              }
            >
              <div className="space-y-4">
                <p className="text-sm text-slate-600">
                  Choose which items appear in the top site header. News, Downloads, Services, Achievements, Affiliations, Projects, Family, and Links reuse content managed under{' '}
                  <a href="/admin/profile-site" className="text-blue-700 hover:underline font-semibold">
                    Admin → Profile Site
                  </a>
                  .
                </p>

                <div className="bg-sky-50 border-2 border-sky-200 rounded-xl p-4 text-sm text-sky-900">
                  Manage News (writings), Downloads (media assets), Services, Achievements, Affiliations, Projects, Family, and
                  external-link writings under Profile Site. Social URLs on the public profile also appear on the Links page.
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {(
                    [
                      ['showHeaderHome', 'Home', 'Show Home in the header'],
                      ['showHeaderAbout', 'About', 'Show About in the header'],
                      ['showHeaderEvents', 'Events', 'Show Events in the header'],
                      ['showHeaderFeatures', 'Features', 'Show Features dropdown in the header'],
                      ['showHeaderCalendar', 'Calendar', 'Show Calendar in the header'],
                      ['showHeaderGallery', 'Gallery', 'Show Gallery in the header'],
                      ['showHeaderContact', 'Contact', 'Show Contact in the header'],
                      ['showHeaderNews', 'News', 'Show News / Perspectives (profile writings list)'],
                      ['showHeaderDownloads', 'Downloads', 'Show Downloads (profile media assets list)'],
                      ['showHeaderServices', 'Services', 'Show Services (professional services catalog)'],
                      ['showHeaderAchievements', 'Achievements', 'Show Achievements (awards, honors, speaking)'],
                      ['showHeaderAffiliations', 'Affiliations', 'Show Affiliations (boards, communities, orgs)'],
                      [
                        'showHeaderAssociateOrBusinessPartners',
                        'Associates or Business Partners',
                        'Show associates or business partners in header (partners, referrals, vendors)',
                      ],
                      [
                        'showHeaderClientTestimonials',
                        'Client Testimonials',
                        'Show Client Testimonials in the header',
                      ],
                      ['showHeaderProjects', 'Projects', 'Show Projects (case studies)'],
                      ['showHeaderFamily', 'Family', 'Show Family (spouse, children, parents, siblings)'],
                      ['showHeaderBooking', 'Book', 'Show Book an appointment (opens the booking section or booking link)'],
                      ['showHeaderTournament', 'Tournament', 'Show the featured tournament in the header (sports team sites)'],
                      ['showHeaderLeagues', 'Leagues', 'Show Leagues in the header (sports team sites)'],
                      ['showNewsAdvertisements', 'News advertisements', 'Show advertisement slots on the news page. Off hides every ad for this tenant.'],
                      ['showHeaderLinks', 'Links', 'Show Links (social URLs + external-link writings)'],
                    ] as const
                  ).map(([name, label, description], index) => (
                    <ToggleCard
                      key={name}
                      toneIndex={index}
                      name={name}
                      label={label}
                      description={description}
                      checked={!!watchedValues[name]}
                      onChange={(checked) => setValue(name, checked)}
                    />
                  ))}
                </div>
              </div>
            </AdminViewSectionCard>

            {/* Personal Profile Homepage Sections */}
            <AdminViewSectionCard
              title="Personal profile sections"
              subtitle="Homepage sections for Personal Profile / Hybrid site types (auto-set by Site Type preset)"
              tone={ADMIN_VIEW_TONES.violet}
              icon={
                <SectionSvgIcon d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              }
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(
                  [
                    ['showPublicProfileHeroSection', 'Show Profile Hero Section', 'Display the personal profile hero on the homepage'],
                    ['showProfileWritingsSection', 'Show Writings Section', 'Display the writings / portfolio section'],
                    ['showProfileAchievementsSection', 'Show Achievements Section', 'Display the achievements timeline section'],
                    ['showProfileAffiliationsSection', 'Show Affiliations Section', 'Display the community / board affiliations section'],
                    ['showProfileMediaDownloadsSection', 'Show Media Downloads Section', 'Display the downloadable media / documents section'],
                    ['showProfileContactSection', 'Show Profile Contact Section', 'Display the profile contact section'],
                    ['showProfileProjectsSection', 'Show Profile Projects Section', 'Display case-study / project cards on the homepage'],
                    ['showProfileServicesSection', 'Show Professional Services Section', 'Display the professional services catalog (tax, financial consulting, etc.)'],
                    ['showProfileFamilySection', 'Show Family Section', 'Display family members (spouse, children, parents, siblings) on the homepage'],
                    ['showProfilePortfolioSection', 'Show Portfolio Section', 'Display featured gallery albums as a portfolio strip (photographers, artists)'],
                    ['showProfileStatsSection', 'Show Stats Section', 'Display season and career numbers (athletes)'],
                    ['showProfileBookingSection', 'Show Book an Appointment Section', "Display the owner's booking page (Calendly etc.) when a booking link is set on the profile"],
                  ] as const
                ).map(([name, label, description], index) => (
                  <ToggleCard
                    key={name}
                    toneIndex={index}
                    name={name}
                    label={label}
                    description={description}
                    checked={Boolean(watchedValues[name])}
                    onChange={(checked) => setValue(name, checked)}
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
              title="Payments & billing"
              subtitle="Payment gateways and recurring membership Stripe routing"
              tone={ADMIN_VIEW_TONES.indigo}
              icon={
                <SectionSvgIcon d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
              }
            >
              <div className="space-y-5">
                <TenantPaymentGateways tenantId={tenantIdForUpload} />
                {watchedValues.isMembershipSubscriptionEnabled && (
                  <MembershipStripeAccountPanel
                    tenantId={tenantIdForUpload}
                    mode={watchedValues.membershipStripeAccountMode || 'PLATFORM'}
                    onModeChange={(value) => setValue('membershipStripeAccountMode', value)}
                  />
                )}
              </div>
            </AdminViewSectionCard>

            {/* Gas Station AI Engine (GAS_STATION site type) */}
            <AdminViewSectionCard
              title="Gas Station AI Engine"
              subtitle="Enable the gas station COO module and connect the external AI engine (GAS_STATION site type)"
              tone={ADMIN_VIEW_TONES.emerald}
              icon={
                <SectionSvgIcon d="M13 10V3L4 14h7v7l9-11h-7z" />
              }
            >
              <ToggleCard
                toneClass="border-emerald-200 bg-emerald-50/70"
                name="enableGasStationModule"
                label="Enable Gas Station Module"
                description="Show the gas station COO admin module for this tenant"
                checked={watchedValues.enableGasStationModule || false}
                onChange={(checked) => setValue('enableGasStationModule', checked)}
              />

              {watchedValues.enableGasStationModule && (
                <div className="space-y-6 bg-emerald-50/30 border-2 border-emerald-200 rounded-xl p-5 sm:p-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      AI Engine Base URL
                    </label>
                    <input
                      type="url"
                      {...register('gasAiEngineBaseUrl', {
                        maxLength: { value: 1024, message: 'Base URL must be 1024 characters or less' }
                      })}
                      className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                      placeholder="https://engine.example.com"
                    />
                    <p className="mt-1 text-sm text-gray-500">
                      Invoked server-side only; never exposed to the browser
                    </p>
                    {errors.gasAiEngineBaseUrl && (
                      <p className="mt-1 text-sm text-red-600">{errors.gasAiEngineBaseUrl.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      API Key Reference
                    </label>
                    <input
                      type="text"
                      {...register('gasAiEngineApiKeyRef', {
                        maxLength: { value: 512, message: 'API key reference must be 512 characters or less' }
                      })}
                      className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                      placeholder="secrets-manager reference, e.g. arn:aws:secretsmanager:..."
                    />
                    <p className="mt-1 text-sm text-gray-500">
                      Secrets-manager reference only — never paste the raw API key
                    </p>
                    {errors.gasAiEngineApiKeyRef && (
                      <p className="mt-1 text-sm text-red-600">{errors.gasAiEngineApiKeyRef.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Webhook Token
                    </label>
                    <input
                      type="password"
                      {...register('gasAiEngineWebhookToken', {
                        maxLength: { value: 1048, message: 'Webhook token must be 1048 characters or less' }
                      })}
                      className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                      placeholder="Token the engine presents on write-back callbacks"
                    />
                    {errors.gasAiEngineWebhookToken && (
                      <p className="mt-1 text-sm text-red-600">{errors.gasAiEngineWebhookToken.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Daily Brief Hour (local)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="23"
                      {...register('gasDailyBriefHourLocal', {
                        min: { value: 0, message: 'Hour must be between 0 and 23' },
                        max: { value: 23, message: 'Hour must be between 0 and 23' },
                        valueAsNumber: true
                      })}
                      className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                      placeholder="6"
                    />
                    <p className="mt-1 text-sm text-gray-500">
                      Hour (0–23) the morning brief is expected; interpreted per station timezone
                    </p>
                    {errors.gasDailyBriefHourLocal && (
                      <p className="mt-1 text-sm text-red-600">{errors.gasDailyBriefHourLocal.message}</p>
                    )}
                  </div>
                </div>
              )}
            </AdminViewSectionCard>

            <AdminViewSectionCard
              title="Retail AI Engine"
              subtitle="Shared morning brief for gas stations and liquor stores. Fuel rules stay on a gas tenant; liquor rules stay on a liquor tenant."
              tone={ADMIN_VIEW_TONES.violet}
              icon={
                <SectionSvgIcon d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              }
            >
              <ToggleCard
                toneClass="border-violet-200 bg-violet-50/70"
                name="enableRetailModule"
                label="Enable Retail Module"
                description="Turn on the shared retail morning brief for this tenant"
                checked={watchedValues.enableRetailModule || false}
                onChange={(checked) => setValue('enableRetailModule', checked)}
              />
              {watchedValues.enableRetailModule && (
                <div className="space-y-6 bg-violet-50/30 border-2 border-violet-200 rounded-xl p-5 sm:p-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Retail AI Engine Base URL</label>
                    <input
                      type="url"
                      {...register('retailAiEngineBaseUrl', {
                        maxLength: { value: 1024, message: 'Base URL must be 1024 characters or less' },
                      })}
                      className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                      placeholder="https://engine.example.com"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">API Key Reference</label>
                    <input
                      type="text"
                      {...register('retailAiEngineApiKeyRef', {
                        maxLength: { value: 512, message: 'API key reference must be 512 characters or less' },
                      })}
                      className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                      placeholder="secrets-manager reference"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Webhook Token</label>
                    <input
                      type="text"
                      {...register('retailAiEngineWebhookToken', {
                        maxLength: { value: 1048, message: 'Webhook token must be 1048 characters or less' },
                      })}
                      className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Daily Brief Hour (local)</label>
                    <input
                      type="number"
                      {...register('retailDailyBriefHourLocal', {
                        min: { value: 0, message: 'Hour must be 0-23' },
                        max: { value: 23, message: 'Hour must be 0-23' },
                        valueAsNumber: true,
                      })}
                      className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                      placeholder="6"
                    />
                  </div>
                </div>
              )}
            </AdminViewSectionCard>

            {/* WhatsApp Integration */}
            <AdminViewSectionCard
              title="WhatsApp Integration"
              subtitle="Configure WhatsApp Business API integration for automated messaging"
              tone={ADMIN_VIEW_TONES.teal}
              icon={
                <SectionSvgIcon d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              }
            >
              <div className="flex justify-end">
                <a
                  href="/admin/whatsapp-settings"
                  className="inline-flex items-center gap-2 rounded-xl border border-teal-300 bg-teal-50 hover:bg-teal-100 px-3.5 py-2 text-sm font-semibold text-teal-800 transition-colors duration-200 cursor-pointer"
                >
                  <span>Advanced Settings</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </a>
              </div>

              <ToggleCard
                toneClass="border-teal-200 bg-teal-50/70"
                name="enableWhatsappIntegration"
                label="Enable WhatsApp Integration"
                description="Allow sending notifications via WhatsApp"
                checked={watchedValues.enableWhatsappIntegration || false}
                onChange={(checked) => setValue('enableWhatsappIntegration', checked)}
              />

              {watchedValues.enableWhatsappIntegration && (
                <div className="space-y-5">
                  {/* Sender */}
                  <AdminViewSubsection title="Which WhatsApp number sends" tone={ADMIN_VIEW_TONES.emerald}>
                    <div className="space-y-4">

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {([
                        ['PLATFORM', 'Shared platform sender', 'Messages come from the platform WhatsApp number. Nothing else to set up.'],
                        ['TENANT', 'Our own WhatsApp number', 'Messages come from this organization\'s own Twilio account and WhatsApp number.'],
                      ] as const).map(([value, title, hint]) => (
                        <label
                          key={value}
                          className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer ${
                            (watchedValues.whatsappSenderMode || 'PLATFORM') === value
                              ? 'border-green-500 bg-green-50'
                              : 'border-gray-300 bg-white'
                          }`}
                        >
                          <input
                            type="radio"
                            value={value}
                            checked={(watchedValues.whatsappSenderMode || 'PLATFORM') === value}
                            onChange={() => setValue('whatsappSenderMode', value)}
                            className="mt-1"
                          />
                          <span>
                            <span className="block text-sm font-semibold text-gray-900">{title}</span>
                            <span className="block text-xs text-gray-600">{hint}</span>
                          </span>
                        </label>
                      ))}
                    </div>

                    {(watchedValues.whatsappSenderMode || 'PLATFORM') === 'TENANT' && (
                      <div className="space-y-4">
                        <p className="text-sm text-gray-600">
                          Register the number as a WhatsApp sender in your Twilio account first (Twilio Console, Messaging,
                          Senders, WhatsApp senders). The auth token is stored encrypted and is never shown again.
                        </p>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">WhatsApp number</label>
                          <input
                            type="text"
                            {...register('twilioWhatsappFrom')}
                            className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                            placeholder="+15558394609"
                          />
                          {errors.twilioWhatsappFrom && (
                            <p className="mt-1 text-sm text-red-600">{errors.twilioWhatsappFrom.message}</p>
                          )}
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">Twilio Account SID</label>
                          <input
                            type="text"
                            {...register('twilioAccountSid')}
                            className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                            placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                          />
                          {errors.twilioAccountSid && (
                            <p className="mt-1 text-sm text-red-600">{errors.twilioAccountSid.message}</p>
                          )}
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">Twilio Auth Token</label>
                          <input
                            type="password"
                            autoComplete="new-password"
                            {...register('twilioAuthToken')}
                            disabled={removeSavedTwilioToken}
                            className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base disabled:bg-gray-100"
                            placeholder={
                              initialData?.twilioAuthTokenSet && !removeSavedTwilioToken
                                ? 'Saved. Leave blank to keep it, or enter a new token to replace it'
                                : 'Enter your Twilio Auth Token'
                            }
                          />
                          {errors.twilioAuthToken && (
                            <p className="mt-1 text-sm text-red-600">{errors.twilioAuthToken.message}</p>
                          )}
                          {initialData?.twilioAuthTokenSet && (
                            <label className="mt-2 flex items-center gap-2 text-sm text-gray-700">
                              <input
                                type="checkbox"
                                checked={removeSavedTwilioToken}
                                onChange={(e) => {
                                  setRemoveSavedTwilioToken(e.target.checked);
                                  if (e.target.checked) setValue('twilioAuthToken', '');
                                }}
                              />
                              Remove the saved token
                            </label>
                          )}
                        </div>

                        <p className="text-sm text-gray-600">
                          {initialData?.whatsappCredentialsVerifiedAt
                            ? `Last verified ${new Date(initialData.whatsappCredentialsVerifiedAt).toLocaleString()}.`
                            : 'Not verified yet.'}{' '}
                          After saving, open the{' '}
                          <a href="/admin/whatsapp/send" className="text-blue-700 hover:underline">
                            WhatsApp page
                          </a>{' '}
                          and press Test connection to verify the account and number.
                        </p>
                      </div>
                    )}
                    </div>
                  </AdminViewSubsection>

                  {/* Message Settings */}
                  <AdminViewSubsection title="Message settings" tone={ADMIN_VIEW_TONES.cyan}>
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <ToggleCard
                          toneClass="border-cyan-200 bg-cyan-50/70"
                          name="enableWhatsappNotifications"
                          label="Enable WhatsApp Notifications"
                          description="Send automated notifications for events, payments, and updates"
                          checked={watchedValues.enableWhatsappNotifications || false}
                          onChange={(checked) => setValue('enableWhatsappNotifications', checked)}
                        />
                        <ToggleCard
                          toneClass="border-sky-200 bg-sky-50/70"
                          name="enableWhatsappMarketing"
                          label="Enable WhatsApp Marketing"
                          description="Allow sending marketing messages and promotional content"
                          checked={watchedValues.enableWhatsappMarketing || false}
                          onChange={(checked) => setValue('enableWhatsappMarketing', checked)}
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Default Message Template
                        </label>
                        <select
                          {...register('whatsappDefaultTemplate')}
                          className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                        >
                          <option value="">Select a template</option>
                          <option value="welcome_template">Welcome Template</option>
                          <option value="event_reminder">Event Reminder</option>
                          <option value="payment_confirmation">Payment Confirmation</option>
                          <option value="ticket_confirmation">Ticket Confirmation</option>
                        </select>
                        {errors.whatsappDefaultTemplate && (
                          <p className="mt-1 text-sm text-red-600">{errors.whatsappDefaultTemplate.message}</p>
                        )}
                      </div>
                    </div>
                  </AdminViewSubsection>

                  {/* Delivery Settings */}
                  <AdminViewSubsection title="Delivery settings" tone={ADMIN_VIEW_TONES.amber}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Maximum Messages Per Day
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="10000"
                          {...register('whatsappMaxMessagesPerDay', {
                            min: { value: 1, message: 'Must be at least 1' },
                            max: { value: 10000, message: 'Must be at most 10,000' }
                          })}
                          className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                          placeholder="1000"
                        />
                        {errors.whatsappMaxMessagesPerDay && (
                          <p className="mt-1 text-sm text-red-600">{errors.whatsappMaxMessagesPerDay.message}</p>
                        )}
                        <p className="mt-1 text-xs text-gray-500">
                          Set a daily limit to control costs and prevent abuse
                        </p>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Message Rate Limit (per minute)
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="100"
                          {...register('whatsappRateLimit', {
                            min: { value: 1, message: 'Must be at least 1' },
                            max: { value: 100, message: 'Must be at most 100' }
                          })}
                          className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                          placeholder="10"
                        />
                        {errors.whatsappRateLimit && (
                          <p className="mt-1 text-sm text-red-600">{errors.whatsappRateLimit.message}</p>
                        )}
                        <p className="mt-1 text-xs text-gray-500">
                          Maximum number of messages that can be sent per minute
                        </p>
                      </div>
                    </div>
                  </AdminViewSubsection>

                  {/* Webhook Configuration */}
                  <AdminViewSubsection title="Webhook configuration" tone={ADMIN_VIEW_TONES.indigo}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Webhook URL
                        </label>
                        <input
                          type="url"
                          {...register('whatsappWebhookUrl', {
                            pattern: {
                              value: /^https?:\/\/.+/,
                              message: 'Please enter a valid webhook URL'
                            }
                          })}
                          className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                          placeholder="https://yourdomain.com/api/webhooks/whatsapp"
                        />
                        {errors.whatsappWebhookUrl && (
                          <p className="mt-1 text-sm text-red-600">{errors.whatsappWebhookUrl.message}</p>
                        )}
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Webhook Token
                        </label>
                        <input
                          type="password"
                          {...register('whatsappWebhookToken', {
                            minLength: {
                              value: 16,
                              message: 'Webhook token must be at least 16 characters'
                            }
                          })}
                          className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                          placeholder="Enter webhook verification token"
                        />
                        {errors.whatsappWebhookToken && (
                          <p className="mt-1 text-sm text-red-600">{errors.whatsappWebhookToken.message}</p>
                        )}
                      </div>
                    </div>
                  </AdminViewSubsection>

                  {/* Quick Actions */}
                  <div className="rounded-xl border-2 border-teal-200 bg-teal-50/50 p-4 sm:p-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h5 className="text-sm font-semibold text-slate-900">Quick Actions</h5>
                        <p className="text-xs text-slate-600 mt-1">
                          Test your configuration or access advanced settings
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setTestConnectionDialog({
                              status: 'error',
                              title: 'Not available yet',
                              message:
                                'Test connection for this integration is not implemented yet. Use Advanced Settings to review WhatsApp configuration.',
                            });
                          }}
                          className="flex-shrink-0 h-12 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-2.5 px-4 transition-all duration-200 motion-safe:hover:scale-105 cursor-pointer"
                          title="Test Connection"
                          aria-label="Test Connection"
                        >
                          <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-blue-200 flex items-center justify-center">
                            <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                            </svg>
                          </div>
                          <span className="text-sm font-semibold text-blue-700">Test Connection</span>
                        </button>
                        <a
                          href="/admin/whatsapp-settings"
                          className="flex-shrink-0 h-12 rounded-xl bg-indigo-100 hover:bg-indigo-200 flex items-center justify-center gap-2.5 px-4 transition-all duration-200 motion-safe:hover:scale-105 cursor-pointer"
                          title="Advanced Settings"
                          aria-label="Advanced Settings"
                        >
                          <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-indigo-200 flex items-center justify-center">
                            <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                          </div>
                          <span className="text-sm font-semibold text-indigo-700">Advanced Settings</span>
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </AdminViewSectionCard>

            {/* Email Marketing Integration */}
            <AdminViewSectionCard
              title="Email Marketing"
              subtitle="Connect an external email provider for promotional campaigns"
              tone={ADMIN_VIEW_TONES.sky}
              icon={
                <SectionSvgIcon d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              }
            >
              <ToggleCard
                toneClass="border-sky-200 bg-sky-50/70"
                name="enableEmailMarketing"
                label="Enable Email Marketing"
                description="Allow sending promotional emails to users"
                checked={watchedValues.enableEmailMarketing || false}
                onChange={(checked) => setValue('enableEmailMarketing', checked)}
              />

              {watchedValues.enableEmailMarketing && (
                <div className="rounded-xl border-2 border-sky-200 bg-sky-50/30 p-5">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email Provider Configuration (JSON)
                  </label>
                  <textarea
                    {...register('emailProviderConfig', {
                      maxLength: {
                        value: 2048,
                        message: 'Configuration must be less than 2048 characters'
                      }
                    })}
                    rows={6}
                    className="mt-1 block w-full border border-gray-400 rounded-xl bg-white focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base font-mono text-sm"
                    placeholder='{"provider": "sendgrid", "apiKey": "your-api-key", "fromEmail": "noreply@example.com"}'
                  />
                  {errors.emailProviderConfig && (
                    <p className="mt-1 text-sm text-red-600">{errors.emailProviderConfig.message}</p>
                  )}
                </div>
              )}
            </AdminViewSectionCard>

            {/* Google AdSense Integration */}
            <AdminViewSectionCard
              title="Google AdSense"
              subtitle="Enable programmatic ad regions on this tenant's public site. Each region maps to an AdSense ad unit slot ID."
              tone={ADMIN_VIEW_TONES.amber}
              icon={
                <SectionSvgIcon d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
              }
            >
              <ToggleCard
                toneClass="border-amber-200 bg-amber-50/70"
                name="enableGoogleAdsense"
                label="Enable Google AdSense"
                description="Show configured ad regions on public pages for this tenant"
                checked={watchedValues.enableGoogleAdsense || false}
                onChange={(checked) => setValue('enableGoogleAdsense', checked)}
              />

              {watchedValues.enableGoogleAdsense && (
                <div className="space-y-4 bg-amber-50/30 border-2 border-amber-200 rounded-xl p-5 sm:p-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Publisher ID *
                    </label>
                    <input
                      type="text"
                      {...register('googleAdsensePublisherId', {
                        validate: (value) => {
                          if (!watch('enableGoogleAdsense')) {
                            return true;
                          }
                          const trimmed = value?.trim() ?? '';
                          if (!trimmed) {
                            return 'Publisher ID is required when Google AdSense is enabled';
                          }
                          if (!/^ca-pub-[0-9]+$/.test(trimmed)) {
                            return 'Publisher ID must start with ca-pub- followed by digits';
                          }
                          if (trimmed.length > 32) {
                            return 'Publisher ID must not exceed 32 characters';
                          }
                          return true;
                        },
                      })}
                      className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base font-mono text-sm"
                      placeholder="ca-pub-1234567890123456"
                    />
                    {errors.googleAdsensePublisherId && (
                      <p className="mt-1 text-sm text-red-600">{errors.googleAdsensePublisherId.message}</p>
                    )}
                  </div>

                  <GoogleAdsensePlacementsFields
                    value={adsensePlacements}
                    onChange={(fields) => {
                      setAdsensePlacements(fields);
                      if (adsensePlacementsFormError) {
                        setAdsensePlacementsFormError('');
                      }
                    }}
                    fieldErrors={adsensePlacementErrors}
                    onFieldBlur={handleAdsensePlacementBlur}
                  />
                  {adsensePlacementsFormError && (
                    <p className="mt-1 text-sm text-red-600">{adsensePlacementsFormError}</p>
                  )}
                </div>
              )}
            </AdminViewSectionCard>
          </div>
        )}

        {/* Limits Tab */}
        {activeTab === 'limits' && (
          <div className="space-y-6">
            <AdminViewSectionCard
              title="Usage limits & fees"
              subtitle="Capacity ceilings and platform fee percentage for this tenant"
              tone={ADMIN_VIEW_TONES.amber}
              icon={
                <SectionSvgIcon d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              }
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Max Events Per Month
                </label>
                <input
                  type="number"
                  min="1"
                  {...register('maxEventsPerMonth', {
                    min: { value: 1, message: 'Must be at least 1' }
                  })}
                  className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                  placeholder="Unlimited if empty"
                />
                {errors.maxEventsPerMonth && (
                  <p className="mt-1 text-sm text-red-600">{errors.maxEventsPerMonth.message}</p>
                )}
                <p className="mt-1 text-sm text-gray-500">Leave empty for unlimited events</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Max Attendees Per Event
                </label>
                <input
                  type="number"
                  min="1"
                  {...register('maxAttendeesPerEvent', {
                    min: { value: 1, message: 'Must be at least 1' }
                  })}
                  className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                  placeholder="Unlimited if empty"
                />
                {errors.maxAttendeesPerEvent && (
                  <p className="mt-1 text-sm text-red-600">{errors.maxAttendeesPerEvent.message}</p>
                )}
                <p className="mt-1 text-sm text-gray-500">Leave empty for unlimited attendees</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Default Event Capacity
                </label>
                <input
                  type="number"
                  min="1"
                  {...register('defaultEventCapacity', {
                    min: { value: 1, message: 'Must be at least 1' }
                  })}
                  className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                  placeholder="100"
                />
                {errors.defaultEventCapacity && (
                  <p className="mt-1 text-sm text-red-600">{errors.defaultEventCapacity.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Platform Fee Percentage
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.0001"
                    min="0"
                    max="100"
                    {...register('platformFeePercentage', {
                      min: { value: 0, message: 'Must be at least 0%' },
                      max: { value: 100, message: 'Must be at most 100%' }
                    })}
                    className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base pr-8"
                    placeholder="0.0000"
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <span className="text-gray-500 sm:text-sm">%</span>
                  </div>
                </div>
                {errors.platformFeePercentage && (
                  <p className="mt-1 text-sm text-red-600">{errors.platformFeePercentage.message}</p>
                )}
                <p className="mt-1 text-sm text-gray-500">Platform fee as a percentage (e.g., 2.5 for 2.5%)</p>
              </div>
              </div>
            </AdminViewSectionCard>
          </div>
        )}

        {/* Homepage Hero Tab */}
        {activeTab === 'homepageHero' && (
          <div className="space-y-6">
            <input type="hidden" {...register('defaultHeroImageUrlsJson')} />
            <input type="hidden" {...register('defaultHeroMaxDisplayCount')} />

            <AdminViewSectionCard
              title="Homepage hero"
              subtitle="Control event hero slides and manage default hero imagery for this tenant"
              tone={ADMIN_VIEW_TONES.cyan}
              icon={
                <SectionSvgIcon d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              }
            >
              <ToggleCard
                toneClass="border-cyan-200 bg-cyan-50/70"
                name="displayEventHeroImages"
                label="Show event hero images"
                description="When enabled, upcoming events with hero media appear in the homepage hero slideshow. When disabled, only tenant default hero slides (if configured) or the fallback image are shown."
                checked={displayEventHeroImages ?? true}
                onChange={(checked) => setValue('displayEventHeroImages', checked)}
              />

              <TenantDefaultHeroManager
              settingsId={settingsId ?? undefined}
              tenantIdForUpload={tenantIdForUpload}
              initialSlides={heroSlides}
              maxDisplayCount={watch('defaultHeroMaxDisplayCount') ?? DEFAULT_MAX_DISPLAY_COUNT}
              displayMode={(watch('defaultHeroDisplayMode') as DefaultHeroDisplayMode) || 'slideshow'}
              includeWithEvents={watch('defaultHeroIncludeWithEvents') ?? true}
              onSlidesChange={(slides) => {
                setHeroSlides(slides);
                setValue('defaultHeroImageUrlsJson', serializeDefaultHeroSlides(slides));
              }}
              onMaxDisplayCountChange={(count) =>
                setValue('defaultHeroMaxDisplayCount', clampHeroMaxDisplayCount(count))
              }
              onDisplayModeChange={(mode) => setValue('defaultHeroDisplayMode', mode)}
              onIncludeWithEventsChange={(value) => setValue('defaultHeroIncludeWithEvents', value)}
              disabled={!settingsId}
              mode={mode}
            />
            </AdminViewSectionCard>
          </div>
        )}

        {/* Customization Tab */}
        {activeTab === 'customization' && (
          <div className="space-y-6">
            <AdminViewSectionCard
              title="Custom styling"
              subtitle="Optional CSS and JavaScript injected across this tenant's public pages"
              tone={ADMIN_VIEW_TONES.orange}
              icon={
                <SectionSvgIcon d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
              }
            >
              <div className="space-y-6">

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Custom CSS
              </label>
              <textarea
                {...register('customCss', {
                  maxLength: {
                    value: 8192,
                    message: 'CSS must be less than 8192 characters'
                  }
                })}
                rows={12}
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base font-mono text-sm"
                placeholder="/* Add your custom CSS here */"
              />
              {errors.customCss && (
                <p className="mt-1 text-sm text-red-600">{errors.customCss.message}</p>
              )}
              <p className="mt-1 text-sm text-gray-500">
                Custom CSS will be applied to all pages. Use with caution.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Custom JavaScript
              </label>
              <textarea
                {...register('customJs', {
                  maxLength: {
                    value: 16384,
                    message: 'JavaScript must be less than 16384 characters'
                  }
                })}
                rows={12}
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base font-mono text-sm"
                placeholder="// Add your custom JavaScript here"
              />
              {errors.customJs && (
                <p className="mt-1 text-sm text-red-600">{errors.customJs.message}</p>
              )}
              <p className="mt-1 text-sm text-gray-500">
                Custom JavaScript will be loaded on all pages. Use with extreme caution.
              </p>
            </div>
              </div>
            </AdminViewSectionCard>

            {/* Email Branding */}
            <AdminViewSectionCard
              title="Email branding"
              subtitle="Header image and custom HTML footer used in outbound and contact-form emails"
              tone={ADMIN_VIEW_TONES.sky}
              icon={
                <SectionSvgIcon d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              }
            >
              <div
                className="rounded-xl border-2 border-violet-300 bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-900"
                role="note"
              >
                This can also serve as the header and footer for the contact us email sent from contact forms.
              </div>

              <AdminViewSubsection title="Email header image" tone={ADMIN_VIEW_TONES.cyan}>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email Header Image File
                </label>
                {emailHeaderImageUrl ? (
                  <div className="relative inline-block max-w-xl w-full">
                    <div className="rounded-xl border-2 border-slate-200 overflow-hidden bg-white shadow-sm">
                      <div className="bg-slate-100 p-4 flex justify-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={emailHeaderImageUrl}
                          alt="Email header image"
                          className="max-w-full h-auto max-h-48 rounded-lg object-contain"
                        />
                      </div>
                      <AdminImageCardMeta
                        title="Current email header"
                        href={emailHeaderImageUrl}
                        openLabel="Open image"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveHeaderImage}
                      className="mt-2 flex-shrink-0 w-14 h-14 rounded-xl bg-red-100 hover:bg-red-200 flex items-center justify-center transition-all duration-300 hover:scale-110"
                      title="Remove header image"
                      aria-label="Remove header image"
                    >
                      <svg className="w-10 h-10 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                ) : (
                  <div>
                    <input
                      ref={headerImageFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleHeaderImageUpload}
                      disabled={uploadingHeaderImage || !settingsId}
                      className="hidden"
                    />
                    <div
                      onDragOver={handleHeaderImageDragOver}
                      onDragLeave={handleHeaderImageDragLeave}
                      onDrop={handleHeaderImageDrop}
                      onClick={() => !uploadingHeaderImage && settingsId && headerImageFileInputRef.current?.click()}
                      className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed w-full ${
                        isDraggingHeaderImage
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-300 hover:border-blue-500'
                      } ${uploadingHeaderImage || !settingsId ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      <div className={`flex-shrink-0 w-14 h-14 rounded-xl mx-auto mb-2 flex items-center justify-center transition-all duration-300 ${
                        isDraggingHeaderImage ? 'bg-blue-100' : 'bg-gray-100'
                      }`}>
                        <svg className={`w-10 h-10 ${isDraggingHeaderImage ? 'text-blue-500' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                        </svg>
                      </div>
                      <p className={`text-sm ${
                        isDraggingHeaderImage ? 'text-blue-600 font-semibold' : 'text-gray-600'
                      }`}>
                        {uploadingHeaderImage
                          ? 'Uploading...'
                          : isDraggingHeaderImage
                            ? 'Drop image here'
                            : 'Click to upload or drag and drop email header image'}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        Image files only (PNG, JPG, GIF, etc.)
                      </p>
                    </div>
                  </div>
                )}
                {headerImageUploadStatus !== 'idle' && (
                  <div className={`mt-2 p-2 rounded text-sm ${
                    headerImageUploadStatus === 'success' ? 'bg-green-100 text-green-800' :
                    headerImageUploadStatus === 'error' ? 'bg-red-100 text-red-800' :
                    'bg-blue-100 text-blue-800'
                  }`}>
                    {headerImageUploadMessage}
                  </div>
                )}
              </div>
              </AdminViewSubsection>

              {/* Email Footer HTML Upload */}
              <AdminViewSubsection title="Email footer HTML" tone={ADMIN_VIEW_TONES.violet}>

              <div className="rounded-lg border border-purple-200 bg-purple-50/60 p-4 mb-4">
                <p className="text-base font-semibold text-gray-900 mb-2">How to create and upload a custom email footer</p>
                <ol className="list-decimal pl-5 space-y-2 text-sm text-gray-700">
                  <li>
                    Save this tenant settings record first (edit mode) so uploads can write{' '}
                    <code className="text-xs bg-purple-100 px-1 rounded">emailFooterHtmlUrl</code>.
                  </li>
                  <li>
                    Build an email-safe HTML file that matches <span className="font-semibold">this tenant&apos;s</span> public
                    site footer (logo, colors, links, contact)—not a global/dark template. Ask Cursor to follow the{' '}
                    <code className="text-xs bg-purple-100 px-1 rounded">email_html_footer_generator</code> rule, or start from
                    the table/inline-CSS example at{' '}
                    <code className="text-xs bg-purple-100 px-1 rounded">public/images/keralacenter_email/email_footer.html</code>{' '}
                    (structure only; change branding per site).
                  </li>
                  <li>
                    Use HTML tables and <span className="font-semibold">inline styles</span>, about 600px wide. Optional:{' '}
                    <code className="text-xs bg-purple-100 px-1 rounded">{'{{LOGO_URL}}'}</code> so batch-jobs can substitute the
                    tenant logo from settings.
                  </li>
                  <li>
                    Upload the <code className="text-xs bg-purple-100 px-1 rounded">.html</code> file below. It is stored on S3;
                    batch email jobs load that URL only—not a local repo file.
                  </li>
                  <li>Open the linked URL after upload and confirm colors and layout look correct.</li>
                  <li>
                    Restart <span className="font-semibold">adwiise-agent-batch-jobs</span> (or wait for{' '}
                    <code className="text-xs bg-purple-100 px-1 rounded">tenantFooterHtmlCache</code> eviction) before testing
                    transactional emails so a stale footer is not reused.
                  </li>
                </ol>
                {!settingsId && (
                  <p className="text-xs text-amber-700 mt-3">
                    Available after settings are saved (edit mode).
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email Footer HTML File
                </label>
                {emailFooterHtmlUrl ? (
                  <div className="relative inline-block">
                    <div className="p-4 bg-gray-50 border border-gray-300 rounded-lg">
                      <p className="text-sm text-gray-700 mb-2">Current file:</p>
                      <a
                        href={emailFooterHtmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:text-blue-800 underline text-sm"
                      >
                        {emailFooterHtmlUrl}
                      </a>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveFooterHtml}
                      className="mt-2 flex-shrink-0 w-14 h-14 rounded-xl bg-red-100 hover:bg-red-200 flex items-center justify-center transition-all duration-300 hover:scale-110"
                      title="Remove footer HTML"
                      aria-label="Remove footer HTML"
                    >
                      <svg className="w-10 h-10 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                ) : (
                  <div>
                    <input
                      ref={footerHtmlFileInputRef}
                      type="file"
                      accept=".html,text/html"
                      onChange={handleFooterHtmlUpload}
                      disabled={uploadingFooterHtml || !settingsId}
                      className="hidden"
                    />
                    <div
                      onDragOver={handleFooterHtmlDragOver}
                      onDragLeave={handleFooterHtmlDragLeave}
                      onDrop={handleFooterHtmlDrop}
                      onClick={() => !uploadingFooterHtml && settingsId && footerHtmlFileInputRef.current?.click()}
                      className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed w-full ${
                        isDraggingFooterHtml
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-300 hover:border-blue-500'
                      } ${uploadingFooterHtml || !settingsId ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      <div className={`flex-shrink-0 w-14 h-14 rounded-xl mx-auto mb-2 flex items-center justify-center transition-all duration-300 ${
                        isDraggingFooterHtml ? 'bg-blue-100' : 'bg-gray-100'
                      }`}>
                        <svg className={`w-10 h-10 ${isDraggingFooterHtml ? 'text-blue-500' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                        </svg>
                      </div>
                      <p className={`text-sm ${
                        isDraggingFooterHtml ? 'text-blue-600 font-semibold' : 'text-gray-600'
                      }`}>
                        {uploadingFooterHtml
                          ? 'Uploading...'
                          : isDraggingFooterHtml
                            ? 'Drop HTML file here'
                            : 'Click to upload or drag and drop email footer HTML file'}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        HTML files only (.html)
                      </p>
                    </div>
                  </div>
                )}
              </div>
              </AdminViewSubsection>
            </AdminViewSectionCard>

            {/* Brand colors & logo */}
            <AdminViewSectionCard
              title="Brand colors & logo"
              subtitle="Primary and secondary theme colors plus the public logo for this tenant ID"
              tone={ADMIN_VIEW_TONES.rose}
              icon={
                <SectionSvgIcon d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
              }
            >
              <AdminViewSubsection title="Brand colors" tone={ADMIN_VIEW_TONES.rose}>
                <p className="text-sm text-slate-600 mb-4">
                  These colors belong to this tenant ID and sit with the logo below.
                </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="primaryColor" className="block text-sm font-medium text-gray-700 mb-2">
                    Primary color
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      aria-label="Primary color picker"
                      value={/^#[0-9A-Fa-f]{6}$/.test(primaryColor || '') ? primaryColor : '#3B82F6'}
                      onChange={(event) => setValue('primaryColor', event.target.value, { shouldDirty: true })}
                      className="h-12 w-14 rounded-lg border border-gray-300 bg-white p-1"
                    />
                    <input
                      id="primaryColor"
                      type="text"
                      maxLength={7}
                      placeholder="#3B82F6"
                      {...register('primaryColor')}
                      className="flex-1 border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="secondaryColor" className="block text-sm font-medium text-gray-700 mb-2">
                    Secondary color
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      aria-label="Secondary color picker"
                      value={/^#[0-9A-Fa-f]{6}$/.test(secondaryColor || '') ? secondaryColor : '#1E40AF'}
                      onChange={(event) => setValue('secondaryColor', event.target.value, { shouldDirty: true })}
                      className="h-12 w-14 rounded-lg border border-gray-300 bg-white p-1"
                    />
                    <input
                      id="secondaryColor"
                      type="text"
                      maxLength={7}
                      placeholder="#1E40AF"
                      {...register('secondaryColor')}
                      className="flex-1 border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base font-mono"
                    />
                  </div>
                </div>
              </div>
              </AdminViewSubsection>

              {/* Tenant Logo Upload */}
              <AdminViewSubsection title="Tenant logo" tone={ADMIN_VIEW_TONES.fuchsia}>
              <p className="text-sm text-gray-600 mb-3">
                Copy this URL for satellite domain branding or other apps. It updates when you upload or remove the logo.
              </p>
              <div className="flex flex-col sm:flex-row gap-2 sm:items-stretch mb-4">
                <input
                  type="text"
                  readOnly
                  value={logoImageUrl || ''}
                  placeholder="No logo URL yet — upload an image below"
                  className="flex-1 min-w-0 text-xs sm:text-sm font-mono border border-gray-300 rounded-lg px-3 py-2.5 bg-gray-50 text-gray-800"
                  title={logoImageUrl || undefined}
                  aria-label="Current tenant logo URL"
                />
                <button
                  type="button"
                  disabled={!logoImageUrl?.trim()}
                  onClick={async () => {
                    if (!logoImageUrl?.trim()) return;
                    try {
                      await navigator.clipboard.writeText(logoImageUrl.trim());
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
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Logo Image
                </label>
                {logoImageUrl ? (
                  <div className="relative inline-block max-w-xs w-full">
                    <div className="rounded-xl border-2 border-slate-200 overflow-hidden bg-white shadow-sm">
                      <div className="bg-slate-100 p-4 flex justify-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={logoImageUrl}
                          alt="Tenant logo"
                          className="max-w-full h-auto max-h-48 rounded-lg object-contain"
                        />
                      </div>
                      <AdminImageCardMeta title="Tenant logo" href={logoImageUrl} openLabel="Open image" />
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveLogo}
                      className="absolute top-2 right-2 flex-shrink-0 w-14 h-14 rounded-xl bg-red-100 hover:bg-red-200 flex items-center justify-center transition-all duration-300 hover:scale-110 shadow-lg"
                      title="Remove logo"
                      aria-label="Remove logo"
                    >
                      <svg className="w-10 h-10 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                ) : (
                  <div>
                    <input
                      ref={logoFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      disabled={uploadingLogo || !settingsId}
                      className="hidden"
                    />
                    <div
                      onDragOver={handleLogoDragOver}
                      onDragLeave={handleLogoDragLeave}
                      onDrop={handleLogoDrop}
                      onClick={() => !uploadingLogo && settingsId && logoFileInputRef.current?.click()}
                      className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed w-full ${
                        isDraggingLogo
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-300 hover:border-blue-500'
                      } ${uploadingLogo || !settingsId ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      <div className={`flex-shrink-0 w-14 h-14 rounded-xl mx-auto mb-2 flex items-center justify-center transition-all duration-300 ${
                        isDraggingLogo ? 'bg-blue-100' : 'bg-gray-100'
                      }`}>
                        <svg className={`w-10 h-10 ${isDraggingLogo ? 'text-blue-500' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                        </svg>
                      </div>
                      <p className={`text-sm ${
                        isDraggingLogo ? 'text-blue-600 font-semibold' : 'text-gray-600'
                      }`}>
                        {uploadingLogo
                          ? 'Uploading...'
                          : isDraggingLogo
                            ? 'Drop image here'
                            : 'Click to upload or drag and drop tenant logo image'}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        PNG, JPG, GIF up to {IMAGE_MAX_LABEL}
                      </p>
                    </div>
                  </div>
                )}
              </div>
              </AdminViewSubsection>
            </AdminViewSectionCard>
          </div>
        )}

        {/* Form Actions */}
        <div className="rounded-2xl border-2 border-indigo-200 bg-gradient-to-r from-indigo-50/80 via-white to-emerald-50/80 p-4 sm:px-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <p className="text-xs sm:text-sm text-slate-600">
            Changes are saved when you click <span className="font-semibold text-slate-800">Save</span>. File uploads save immediately.
          </p>
          <div className="flex flex-row flex-wrap justify-end gap-3 sm:gap-4">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting || loading}
            className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 px-6 transition-all duration-200 motion-safe:hover:scale-105 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            title="Cancel"
            aria-label="Cancel"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <span className="font-semibold text-blue-700">Cancel</span>
          </button>
          <button
            type="submit"
            disabled={isSubmitting || loading}
            className="flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 px-6 transition-all duration-200 motion-safe:hover:scale-105 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            title={isSubmitting || loading ? 'Saving...' : 'Save'}
            aria-label={isSubmitting || loading ? 'Saving...' : 'Save'}
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
              {isSubmitting || loading ? (
                <svg className="animate-spin w-6 h-6 text-green-600" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
              ) : (
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              )}
            </div>
            <span className="font-semibold text-green-700">{isSubmitting || loading ? 'Saving...' : 'Save'}</span>
          </button>
          </div>
        </div>
      </form>

      {/* Email Footer HTML Upload Status Dialog */}
      <SaveStatusDialog
        isOpen={footerHtmlUploadStatus !== 'idle'}
        status={footerHtmlUploadStatus === 'uploading' ? 'saving' : footerHtmlUploadStatus === 'success' ? 'success' : 'error'}
        title={
          footerHtmlUploadStatus === 'uploading'
            ? 'Uploading...'
            : footerHtmlUploadStatus === 'success'
            ? 'Uploaded Successfully!'
            : 'Upload Failed'
        }
        message={footerHtmlUploadMessage}
        onClose={() => {
          if (footerHtmlUploadStatus === 'error') {
            setFooterHtmlUploadStatus('idle');
            setFooterHtmlUploadMessage('');
          }
        }}
      />

      {/* Logo Upload Status Dialog */}
      <SaveStatusDialog
        isOpen={logoUploadStatus !== 'idle'}
        status={logoUploadStatus === 'uploading' ? 'saving' : logoUploadStatus === 'success' ? 'success' : 'error'}
        title={
          logoUploadStatus === 'uploading'
            ? 'Uploading...'
            : logoUploadStatus === 'success'
            ? 'Uploaded Successfully!'
            : 'Upload Failed'
        }
        message={logoUploadMessage}
        onClose={() => {
          if (logoUploadStatus === 'error') {
            setLogoUploadStatus('idle');
            setLogoUploadMessage('');
          }
        }}
      />

      {/* Email Header Image Upload Status Dialog */}
      <SaveStatusDialog
        isOpen={headerImageUploadStatus !== 'idle'}
        status={headerImageUploadStatus === 'uploading' ? 'saving' : headerImageUploadStatus === 'success' ? 'success' : 'error'}
        title={
          headerImageUploadStatus === 'uploading'
            ? 'Uploading...'
            : headerImageUploadStatus === 'success'
            ? 'Uploaded Successfully!'
            : 'Upload Failed'
        }
        message={headerImageUploadMessage}
        onClose={() => {
          if (headerImageUploadStatus === 'error') {
            setHeaderImageUploadStatus('idle');
            setHeaderImageUploadMessage('');
          }
        }}
      />

      <SaveStatusDialog
        isOpen={formSaveValidationDialog !== null}
        status="error"
        title="Cannot save settings"
        message={formSaveValidationDialog?.message ?? ''}
        details={formSaveValidationDialog?.details ?? []}
        onClose={() => setFormSaveValidationDialog(null)}
      />

      <SaveStatusDialog
        isOpen={testConnectionDialog !== null}
        status={testConnectionDialog?.status ?? 'error'}
        title={testConnectionDialog?.title ?? ''}
        message={testConnectionDialog?.message ?? ''}
        onClose={() => setTestConnectionDialog(null)}
      />
    </div>
  );
}
