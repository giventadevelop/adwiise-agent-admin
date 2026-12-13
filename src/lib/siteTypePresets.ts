import type { TenantSettingsDTO } from '@/types';

export interface SiteTypePresetSettings {
  showEventsSectionInHomePage?: boolean;
  showTeamMembersSectionInHomePage?: boolean;
  showExecutiveCommitteeSectionInHomePage?: boolean;
  showSponsorsSectionInHomePage?: boolean;
  showAssociateOrBusinessPartnersSectionInHomePage?: boolean;
  showPublicProfileHeroSection?: boolean;
  showProfileWritingsSection?: boolean;
  showProfileAchievementsSection?: boolean;
  showProfileAffiliationsSection?: boolean;
  showProfileMediaDownloadsSection?: boolean;
  showProfileContactSection?: boolean;
  showProfileProjectsSection?: boolean;
  showProfileServicesSection?: boolean;
  showProfileFamilySection?: boolean;
  showProfilePortfolioSection?: boolean;
  showProfileStatsSection?: boolean;
  showProfileBookingSection?: boolean;
  showHeaderHome?: boolean;
  showHeaderAbout?: boolean;
  showHeaderEvents?: boolean;
  showHeaderFeatures?: boolean;
  showHeaderCalendar?: boolean;
  showHeaderGallery?: boolean;
  showHeaderContact?: boolean;
  showHeaderNews?: boolean;
  showHeaderDownloads?: boolean;
  showHeaderLinks?: boolean;
  showHeaderServices?: boolean;
  showHeaderAchievements?: boolean;
  showHeaderAffiliations?: boolean;
  showHeaderAssociateOrBusinessPartners?: boolean;
  showHeaderClientTestimonials?: boolean;
  showHeaderProjects?: boolean;
  showHeaderFamily?: boolean;
  showHeaderBooking?: boolean;
  showHeaderTournament?: boolean;
  showLeagueStandingsSectionInHomePage?: boolean;
  showHeaderLeagues?: boolean;
  showNewsAdvertisements?: boolean;
}

const SCHOOL_PRESET: SiteTypePresetSettings = {
  showEventsSectionInHomePage: true,
  showTeamMembersSectionInHomePage: false,
  showExecutiveCommitteeSectionInHomePage: false,
  showSponsorsSectionInHomePage: false,
  showAssociateOrBusinessPartnersSectionInHomePage: false,
  showPublicProfileHeroSection: false,
  showProfileWritingsSection: false,
  showProfileAchievementsSection: false,
  showProfileAffiliationsSection: false,
  showProfileMediaDownloadsSection: false,
  showProfileContactSection: true,
  showProfileProjectsSection: false,
  showProfileServicesSection: false,
  showProfileFamilySection: false,
  showProfilePortfolioSection: false,
  showProfileStatsSection: false,
  showProfileBookingSection: false,
  showHeaderHome: true,
  showHeaderAbout: true,
  showHeaderEvents: true,
  showHeaderFeatures: false,
  showHeaderCalendar: false,
  showHeaderGallery: true,
  showHeaderContact: true,
  showHeaderNews: true,
  showHeaderDownloads: true,
  showHeaderLinks: false,
  showHeaderServices: false,
  showHeaderAchievements: false,
  showHeaderAffiliations: false,
  showHeaderAssociateOrBusinessPartners: false,
  showHeaderClientTestimonials: false,
  showHeaderProjects: false,
  showHeaderFamily: false,
  showHeaderBooking: false,
  showHeaderTournament: false,
  showLeagueStandingsSectionInHomePage: false,
  showHeaderLeagues: false,
  showNewsAdvertisements: true,
};

const EVENT_ORG_PRESET: SiteTypePresetSettings = {
  showEventsSectionInHomePage: true,
  showTeamMembersSectionInHomePage: false,
  showExecutiveCommitteeSectionInHomePage: false,
  showSponsorsSectionInHomePage: true,
  showAssociateOrBusinessPartnersSectionInHomePage: false,
  showPublicProfileHeroSection: false,
  showProfileWritingsSection: false,
  showProfileAchievementsSection: false,
  showProfileAffiliationsSection: false,
  showProfileMediaDownloadsSection: false,
  showProfileContactSection: false,
  showProfileProjectsSection: false,
  showProfileServicesSection: false,
  showProfileFamilySection: false,
  showProfilePortfolioSection: false,
  showProfileStatsSection: false,
  showProfileBookingSection: false,
  showHeaderHome: true,
  showHeaderAbout: true,
  showHeaderEvents: true,
  showHeaderFeatures: true,
  showHeaderCalendar: true,
  showHeaderGallery: true,
  showHeaderContact: true,
  showHeaderNews: false,
  showHeaderDownloads: false,
  showHeaderLinks: false,
  showHeaderServices: false,
  showHeaderAchievements: false,
  showHeaderAffiliations: false,
  showHeaderAssociateOrBusinessPartners: false,
  showHeaderClientTestimonials: false,
  showHeaderProjects: false,
  showHeaderFamily: false,
  showHeaderBooking: false,
  showHeaderTournament: false,
  showLeagueStandingsSectionInHomePage: false,
  showHeaderLeagues: false,
  showNewsAdvertisements: true,
};

const SPORTS_PRESET: SiteTypePresetSettings = {
  ...EVENT_ORG_PRESET,
  showTeamMembersSectionInHomePage: true,
  showHeaderTournament: true,
};

const CHURCH_PRESET: SiteTypePresetSettings = {
  ...EVENT_ORG_PRESET,
  showExecutiveCommitteeSectionInHomePage: true,
  showSponsorsSectionInHomePage: false,
};

const PERSONAL_PROFILE_PRESET: SiteTypePresetSettings = {
  showEventsSectionInHomePage: false,
  showTeamMembersSectionInHomePage: false,
  showExecutiveCommitteeSectionInHomePage: false,
  showSponsorsSectionInHomePage: false,
  showAssociateOrBusinessPartnersSectionInHomePage: true,
  showPublicProfileHeroSection: true,
  showProfileWritingsSection: true,
  showProfileAchievementsSection: true,
  showProfileAffiliationsSection: true,
  showProfileMediaDownloadsSection: true,
  showProfileContactSection: true,
  showProfileProjectsSection: true,
  showProfileServicesSection: true,
  showProfileFamilySection: true,
  showProfilePortfolioSection: false,
  showProfileStatsSection: false,
  showProfileBookingSection: true,
  showHeaderHome: true,
  showHeaderAbout: true,
  showHeaderEvents: false,
  showHeaderFeatures: false,
  showHeaderCalendar: false,
  showHeaderGallery: true,
  showHeaderContact: true,
  showHeaderNews: true,
  showHeaderDownloads: true,
  showHeaderLinks: true,
  showHeaderServices: true,
  showHeaderAchievements: true,
  showHeaderAffiliations: true,
  showHeaderAssociateOrBusinessPartners: true,
  showHeaderClientTestimonials: true,
  showHeaderProjects: true,
  showHeaderFamily: true,
  showHeaderBooking: true,
  showHeaderTournament: false,
  showLeagueStandingsSectionInHomePage: false,
  showHeaderLeagues: false,
  showNewsAdvertisements: true,
};

const HYBRID_PRESET: SiteTypePresetSettings = {
  ...PERSONAL_PROFILE_PRESET,
  showEventsSectionInHomePage: true,
  showSponsorsSectionInHomePage: true,
  showAssociateOrBusinessPartnersSectionInHomePage: true,
  showHeaderAssociateOrBusinessPartners: true,
  showHeaderClientTestimonials: true,
  showHeaderEvents: true,
  showHeaderFeatures: true,
  showHeaderCalendar: true,
};

// GAS_STATION tenants are dashboard-first: no public homepage sections.
const GAS_STATION_PRESET: SiteTypePresetSettings = {
  showEventsSectionInHomePage: false,
  showTeamMembersSectionInHomePage: false,
  showExecutiveCommitteeSectionInHomePage: false,
  showSponsorsSectionInHomePage: false,
  showAssociateOrBusinessPartnersSectionInHomePage: false,
  showPublicProfileHeroSection: false,
  showProfileWritingsSection: false,
  showProfileAchievementsSection: false,
  showProfileAffiliationsSection: false,
  showProfileMediaDownloadsSection: false,
  showProfileContactSection: false,
  showProfileProjectsSection: false,
  showProfileServicesSection: false,
  showProfileFamilySection: false,
  showProfilePortfolioSection: false,
  showProfileStatsSection: false,
  showProfileBookingSection: false,
  showHeaderHome: true,
  showHeaderAbout: false,
  showHeaderEvents: false,
  showHeaderFeatures: false,
  showHeaderCalendar: false,
  showHeaderGallery: false,
  showHeaderContact: false,
  showHeaderNews: false,
  showHeaderDownloads: false,
  showHeaderLinks: false,
  showHeaderServices: false,
  showHeaderAchievements: false,
  showHeaderAffiliations: false,
  showHeaderAssociateOrBusinessPartners: false,
  showHeaderClientTestimonials: false,
  showHeaderProjects: false,
  showHeaderFamily: false,
  showHeaderBooking: false,
  showHeaderTournament: false,
  showLeagueStandingsSectionInHomePage: false,
  showHeaderLeagues: false,
  showNewsAdvertisements: true,
};

export function getSiteTypePresetSettings(siteType: string, moduleKey?: string | null): SiteTypePresetSettings {
  const moduleName = (moduleKey || '').trim().toUpperCase();
  if (
    moduleName === 'GAS_STATION' ||
    moduleName === 'RETAIL' ||
    siteType === 'RETAIL' ||
    siteType === 'GAS_STATION' ||
    siteType === 'GAS_STATION_ENT' ||
    siteType === 'LIQUOR_STORE' ||
    siteType === 'DUNKIN_DONUTS' ||
    siteType === 'SEVEN_ELEVEN' ||
    siteType === 'RESTAURANT' ||
    siteType === 'CLINIC'
  ) {
    return GAS_STATION_PRESET;
  }
  switch (moduleName || siteType) {
    case 'SPORTS':
    case 'SPORTS_TEAM':
      return SPORTS_PRESET;
    case 'MUSIC':
    case 'MUSIC_BAND':
      return { ...SPORTS_PRESET, showHeaderTournament: false };
    case 'CHURCH':
    case 'CHURCH_ORG':
      return CHURCH_PRESET;
    case 'PROFILE':
    case 'PERSONAL_PROFILE':
      return PERSONAL_PROFILE_PRESET;
    case 'HYBRID':
      return HYBRID_PRESET;
    case 'SCHOOL':
      return SCHOOL_PRESET;
    case 'EVENT':
    case 'EVENT_ORG':
    default:
      return EVENT_ORG_PRESET;
  }
}

export function applySiteTypePresetsToSettings(
  siteType: string,
  current: Partial<TenantSettingsDTO>
): Partial<TenantSettingsDTO> {
  return {
    ...current,
    ...getSiteTypePresetSettings(siteType),
  };
}

export function isProfileSiteType(siteType?: string | null, moduleKey?: string | null): boolean {
  const moduleName = (moduleKey || '').trim().toUpperCase();
  if (moduleName === 'PROFILE' || moduleName === 'HYBRID') return true;
  return siteType === 'PERSONAL_PROFILE' || siteType === 'HYBRID';
}

/** Homepage sections a profile pack turns on. Every other profile section is turned off. */
type ProfileSection =
  | 'writings'
  | 'achievements'
  | 'affiliations'
  | 'media'
  | 'projects'
  | 'services'
  | 'family'
  | 'portfolio'
  | 'stats'
  | 'booking';

const PROFILE_PACK_SECTIONS: Record<string, ProfileSection[]> = {
  ATHLETE: ['achievements', 'stats', 'affiliations', 'media'],
  PHOTOGRAPHER: ['portfolio', 'projects', 'services', 'achievements', 'booking'],
  ARTIST: ['portfolio', 'projects', 'achievements', 'affiliations'],
  MUSICIAN: ['media', 'achievements', 'affiliations', 'services', 'booking'],
  AUTHOR: ['writings', 'media', 'achievements', 'affiliations'],
  SPEAKER: ['media', 'writings', 'achievements', 'services', 'booking'],
};

/**
 * Homepage and header switches for a profile pack (public_profile.profile_pack_code), applied on top of
 * the PERSONAL_PROFILE / HYBRID preset. Returns null for no pack or a pack without its own preset
 * (PROFESSIONAL and tenant packs), which keep the site type preset. Hero and contact stay on.
 */
export function getProfilePackPresetSettings(packCode?: string | null): SiteTypePresetSettings | null {
  const sections = PROFILE_PACK_SECTIONS[(packCode || '').trim().toUpperCase()];
  if (!sections) return null;
  const on = (section: ProfileSection) => sections.includes(section);
  return {
    showPublicProfileHeroSection: true,
    showProfileContactSection: true,
    showProfileWritingsSection: on('writings'),
    showProfileAchievementsSection: on('achievements'),
    showProfileAffiliationsSection: on('affiliations'),
    showProfileMediaDownloadsSection: on('media'),
    showProfileProjectsSection: on('projects'),
    showProfileServicesSection: on('services'),
    showProfileFamilySection: on('family'),
    showProfilePortfolioSection: on('portfolio'),
    showProfileStatsSection: on('stats'),
    showProfileBookingSection: on('booking'),
    showHeaderGallery: true,
    showHeaderAchievements: on('achievements'),
    showHeaderAffiliations: on('affiliations'),
    showHeaderProjects: on('projects'),
    showHeaderServices: on('services'),
    showHeaderFamily: on('family'),
    showHeaderBooking: on('booking'),
  };
}
