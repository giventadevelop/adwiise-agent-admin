import { formatAddressBlock } from '@/lib/formatAddress';
import type { TenantOrganizationDTO, TenantSettingsDTO } from '@/types';
import type { TenantOrganizationIdentity } from '@/lib/resolveTenantOrganizationIdentity';
import { BRAND_NAME } from '@/lib/brand';

const DEFAULT_LOGO_URL =
  'https://cdn.builder.io/api/v1/image/assets%2Fa70a28525f6f491aaa751610252a199c%2Fd7543f582d4f477599d341da96d48e2b?format=webp&width=800';

const DEFAULT_ORG_NAME = BRAND_NAME;
const DEFAULT_DESCRIPTION =
  'Connecting communities through events, culture, and shared experiences.';

/** Charity theme (legacy) vs satellite public site (e.g. keralacenter.org). */
export type SiteFooterLinkVariant = 'charity' | 'satellite';

export interface SiteFooterEmailOptions {
  organizationName?: string;
  description?: string;
  address?: string | null;
  email?: string;
  phone?: string;
  logoUrl?: string;
  homeUrl?: string;
  /** Defaults from homeUrl host when omitted (keralacenter.org → satellite). */
  linkVariant?: SiteFooterLinkVariant;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function linkRow(href: string, label: string, color = '#d1d5db'): string {
  return `<tr><td style="padding:4px 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;">
    <a href="${escapeHtml(href)}" style="color:${color};text-decoration:none;">${escapeHtml(label)}</a>
  </td></tr>`;
}

function resolveLinkVariant(
  homeUrl: string,
  explicit?: SiteFooterLinkVariant
): SiteFooterLinkVariant {
  if (explicit) return explicit;
  const host = homeUrl.toLowerCase();
  if (host.includes('keralacenter.org')) return 'satellite';
  return 'charity';
}

/**
 * Email-safe HTML matching the public site footer (table layout, ~600px wide).
 * Charity variant keeps /charity-theme paths. Satellite variant uses site root paths
 * (Home, About, Events, Gallery, Contact) for tenants such as keralacenter.org.
 */
export function buildSiteFooterEmailHtml(options: SiteFooterEmailOptions = {}): string {
  const orgName = options.organizationName?.trim() || DEFAULT_ORG_NAME;
  const description = options.description?.trim() || DEFAULT_DESCRIPTION;
  const logoUrl = options.logoUrl?.trim() || DEFAULT_LOGO_URL;
  const baseUrl = (options.homeUrl || '').replace(/\/$/, '') || 'https://www.example.com';
  const linkVariant = resolveLinkVariant(baseUrl, options.linkVariant);

  const siteRoot = linkVariant === 'satellite' ? baseUrl : `${baseUrl}/charity-theme`;

  const addressBlock = options.address?.trim()
    ? options.address
        .split('\n')
        .map((line) => escapeHtml(line.trim()))
        .join('<br />')
    : '';

  const contactRows: string[] = [];
  if (addressBlock) {
    contactRows.push(
      `<tr><td style="padding:4px 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#9ca3af;">${addressBlock}</td></tr>`
    );
  }
  if (options.phone?.trim()) {
    const phone = options.phone.trim();
    contactRows.push(
      `<tr><td style="padding:4px 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;">
        <a href="tel:${phone.replace(/\s/g, '')}" style="color:#d1d5db;text-decoration:none;">${escapeHtml(phone)}</a>
      </td></tr>`
    );
  }
  if (options.email?.trim()) {
    const email = options.email.trim();
    contactRows.push(
      `<tr><td style="padding:4px 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;">
        <a href="mailto:${escapeHtml(email)}" style="color:#60a5fa;text-decoration:none;">${escapeHtml(email)}</a>
      </td></tr>`
    );
  }

  const year = new Date().getFullYear();

  const quickLinks =
    linkVariant === 'satellite'
      ? [
          linkRow(siteRoot, 'Home'),
          linkRow(`${siteRoot}/about`, 'About Us'),
          linkRow(`${siteRoot}/events`, 'Events'),
          linkRow(`${siteRoot}/gallery`, 'Gallery'),
          linkRow(`${siteRoot}/contact`, 'Contact'),
        ].join('\n              ')
      : [
          linkRow(siteRoot, 'Home'),
          linkRow(`${siteRoot}#about`, 'About Us'),
          linkRow(`${siteRoot}#causes`, 'Our Causes'),
          linkRow(`${siteRoot}#events`, 'Events'),
          linkRow(`${siteRoot}#contact`, 'Contact'),
        ].join('\n              ');

  const waysToHelp =
    linkVariant === 'satellite'
      ? [
          linkRow(`${siteRoot}/sponsors`, 'Corporate Sponsorship', '#93c5fd'),
          linkRow(`${siteRoot}/sign-up`, 'Membership', '#93c5fd'),
          linkRow(`${siteRoot}/contact`, 'Newsletter Signup', '#93c5fd'),
        ].join('\n              ')
      : [
          linkRow(`${siteRoot}#donate`, 'Make a Donation', '#93c5fd'),
          linkRow(`${siteRoot}#volunteer`, 'Become a Volunteer', '#93c5fd'),
          linkRow(`${siteRoot}#fundraise`, 'Start a Fundraiser', '#93c5fd'),
          linkRow(`${siteRoot}#sponsor`, 'Corporate Sponsorship', '#93c5fd'),
          linkRow(`${siteRoot}#newsletter`, 'Newsletter Signup', '#93c5fd'),
        ].join('\n              ');

  const privacyHref =
    linkVariant === 'satellite' ? `${siteRoot}/privacy` : `${siteRoot}#privacy`;
  const termsHref =
    linkVariant === 'satellite' ? `${siteRoot}/terms` : `${siteRoot}#terms`;
  const aboutLegalHref =
    linkVariant === 'satellite' ? `${siteRoot}/about` : `${siteRoot}#accessibility`;
  const aboutLegalLabel = linkVariant === 'satellite' ? 'About' : 'Accessibility';

  const tagline =
    linkVariant === 'satellite'
      ? 'Community, culture, and events.'
      : 'Making hope happen.';

  return `<!-- Site footer (email-safe, max-width 600px, variant=${linkVariant}) -->
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:600px;margin:0 auto;background-color:#111827;">
  <tr>
    <td style="padding:32px 24px 24px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td width="50%" valign="top" style="padding:0 8px 16px 0;">
            <a href="${escapeHtml(siteRoot)}" style="text-decoration:none;">
              <img src="${escapeHtml(logoUrl)}" alt="${escapeHtml(orgName)}" width="150" height="48" style="display:block;height:48px;width:auto;max-width:150px;border:0;" />
            </a>
            <p style="margin:12px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#9ca3af;">${escapeHtml(description)}</p>
          </td>
          <td width="50%" valign="top" style="padding:0 0 16px 8px;">
            <p style="margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:bold;color:#ffffff;">Get in Touch</p>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
              ${contactRows.join('\n              ')}
            </table>
          </td>
        </tr>
        <tr>
          <td width="50%" valign="top" style="padding:8px 8px 0 0;">
            <p style="margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:bold;color:#ffffff;">Quick Links</p>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
              ${quickLinks}
            </table>
          </td>
          <td width="50%" valign="top" style="padding:8px 0 0 8px;">
            <p style="margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:bold;color:#ffffff;">Ways to Help</p>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
              ${waysToHelp}
            </table>
          </td>
        </tr>
      </table>
    </td>
  </tr>
  <tr>
    <td style="border-top:1px solid #1f2937;padding:20px 24px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#9ca3af;text-align:center;">
            &copy; ${year} <a href="${escapeHtml(siteRoot)}" style="color:#ffffff;text-decoration:none;">${escapeHtml(orgName)}</a>. All rights reserved. ${escapeHtml(tagline)}
          </td>
        </tr>
        <tr>
          <td style="padding-top:8px;font-family:Arial,Helvetica,sans-serif;font-size:12px;text-align:center;">
            <a href="${escapeHtml(privacyHref)}" style="color:#9ca3af;text-decoration:none;margin:0 8px;">Privacy Policy</a>
            <a href="${escapeHtml(termsHref)}" style="color:#9ca3af;text-decoration:none;margin:0 8px;">Terms of Use</a>
            <a href="${escapeHtml(aboutLegalHref)}" style="color:#9ca3af;text-decoration:none;margin:0 8px;">${escapeHtml(aboutLegalLabel)}</a>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>`;
}

export function buildSiteFooterEmailHtmlFromTenant(
  settings: TenantSettingsDTO | null | undefined,
  organization: TenantOrganizationDTO | null | undefined,
  organizationIdentity: TenantOrganizationIdentity,
  homeUrl?: string,
  linkVariant?: SiteFooterLinkVariant
): string {
  const resolvedHome =
    homeUrl ||
    (typeof window !== 'undefined' ? window.location.origin : '') ||
    process.env.NEXT_PUBLIC_APP_URL ||
    '';

  const logoFromTenant =
    organization?.logoUrl?.trim() ||
    settings?.logoImageUrl?.trim() ||
    '';

  return buildSiteFooterEmailHtml({
    organizationName: organization?.organizationName || DEFAULT_ORG_NAME,
    description:
      organizationIdentity.description?.trim() ||
      settings?.description?.trim() ||
      DEFAULT_DESCRIPTION,
    address: formatAddressBlock(organizationIdentity),
    email: settings?.email?.trim() || organization?.contactEmail?.trim() || '',
    phone: settings?.phoneNumber?.trim() || organization?.contactPhone?.trim() || '',
    logoUrl: logoFromTenant || '{{LOGO_URL}}',
    homeUrl: organizationIdentity.websiteUrl?.trim() || resolvedHome,
    linkVariant,
  });
}

/** Default example (static) for copy-to-clipboard when tenant data is not loaded yet. */
export const EXAMPLE_SITE_FOOTER_EMAIL_HTML = buildSiteFooterEmailHtml();

/** Kerala Center (keralacenter.org) satellite footer sample for documentation and ops. */
export const KERALACENTER_SITE_FOOTER_EMAIL_HTML = buildSiteFooterEmailHtml({
  organizationName: 'Kerala Center of New Jersey',
  description:
    'A community hub for Malayalee culture, events, and fellowship in New Jersey.',
  address: 'Kerala Center of New Jersey',
  email: '',
  phone: '',
  logoUrl: '{{LOGO_URL}}',
  homeUrl: 'https://www.keralacenter.org',
  linkVariant: 'satellite',
});
