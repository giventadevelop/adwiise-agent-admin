import { websiteHref } from './data';
import type { SfSponsor } from './types';

const ICONS: Record<string, string> = {
  email: 'M3 5h18v14H3z M3 6l9 7 9-7',
  phone: 'M5 3h4l2 5-2.5 1.5a11 11 0 005 5L15 12l5 2v4a2 2 0 01-2 2A16 16 0 013 5a2 2 0 012-2z',
  website: 'M12 3a9 9 0 100 18 9 9 0 000-18z M3 12h18 M12 3c2.5 2.8 3.5 6 3.5 9s-1 6.2-3.5 9c-2.5-2.8-3.5-6-3.5-9s1-6.2 3.5-9z',
  social: 'M10 14a5 5 0 007 0l3-3a5 5 0 00-7-7l-1 1 M14 10a5 5 0 00-7 0l-3 3a5 5 0 007 7l1-1',
};

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** Email, phone, website and social links of a sponsor, as labelled pills. */
export default function SponsorContactLinks({ sponsor, includeWebsite = true }: { sponsor: SfSponsor; includeWebsite?: boolean }) {
  const links: Array<{ key: string; href: string; label: string; icon: keyof typeof ICONS; external?: boolean }> = [];
  const email = sponsor.contactEmail?.trim();
  const phone = sponsor.contactPhone?.trim();
  const site = includeWebsite ? websiteHref(sponsor.websiteUrl) : null;
  if (email) links.push({ key: 'email', href: `mailto:${email}`, label: email, icon: 'email' });
  if (phone) links.push({ key: 'phone', href: `tel:${phone.replace(/\s/g, '')}`, label: phone, icon: 'phone' });
  if (site) links.push({ key: 'web', href: site, label: site.replace(/^https?:\/\//i, '').replace(/\/$/, ''), icon: 'website', external: true });
  const social: Array<[string, string | null | undefined]> = [
    ['Facebook', sponsor.facebookUrl],
    ['Instagram', sponsor.instagramUrl],
    ['X', sponsor.twitterUrl],
    ['LinkedIn', sponsor.linkedinUrl],
    ['YouTube', sponsor.youtubeUrl],
    ['TikTok', sponsor.tiktokUrl],
  ];
  for (const [label, url] of social) {
    const href = websiteHref(url);
    if (href) links.push({ key: label, href, label, icon: 'social', external: true });
  }
  if (links.length === 0) return null;
  return (
    <ul className="sf-sp-links" role="list">
      {links.map((l) => (
        <li key={l.key}>
          <a href={l.href} className="sf-sp-link" {...(l.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} aria-label={l.icon === 'social' ? `${sponsor.name} on ${l.label}` : undefined}>
            <Icon name={l.icon} />
            <span>{l.label}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
