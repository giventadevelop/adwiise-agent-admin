/**
 * Platform brand identity. Tenant sites show their own organization name;
 * these values apply to the hub and to platform-level fallbacks.
 */
export const BRAND_NAME = 'AdwiiseAgent';
export const BRAND_TAGLINE = 'Websites, events, payments and AI pricing for every organization';

/** Hub host used when NEXT_PUBLIC_PRIMARY_DOMAIN is not set. */
export const BRAND_PRIMARY_HOST = 'www.adwiiseagent.ai';
export const BRAND_APP_URL = `https://${BRAND_PRIMARY_HOST}`;
export const BRAND_CLERK_FRONTEND_API = 'https://clerk.adwiiseagent.ai';

/** Mark + name, no slogan: for light backgrounds, and the white-on-dark variant. */
export const BRAND_LOGO_PATH = '/images/adwiise-agent/new-logo/adwiise-agent-logo-transparent.png';
export const BRAND_LOGO_ON_DARK_PATH = '/images/adwiise-agent/new-logo/adwiise-agent-logo-on-dark-transparent.png';
/** The mark alone, with a thin white rim so it shows on the magenta header. */
export const BRAND_MARK_PATH = '/images/adwiise-agent/new-logo/adwiise-agent-mark.svg';
export const BRAND_SLOGAN = 'Apps and websites by AI agents';
/** Full lockup with the slogan, for dark backgrounds (footer). */
export const BRAND_LOGO_TAGLINE_ON_DARK_PATH = '/images/adwiise-agent/new-logo/adwiise-agent-logo-tagline-on-dark-transparent.png';
export const BRAND_ICON_PATH = '/images/adwiise-agent/adwiise-agent-icon.svg';

/** Previous and backup hub domains; they redirect to the current brand domain. */
export const LEGACY_PRIMARY_BARE_DOMAINS = [
  'event-site-manager.com',
  'kluvo.ai',
  'kluvo.io',
  'adwiiseagent.com',
  'adwiiseflow.com',
];
