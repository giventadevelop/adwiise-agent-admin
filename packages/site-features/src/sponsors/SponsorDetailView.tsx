'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSiteFeaturesUI } from '../ui/SiteFeaturesProvider';
import { websiteHref } from './data';
import SponsorContactLinks from './SponsorContactLinks';
import type { SfSponsorDetail } from './types';

export interface SponsorDetailViewProps {
  detail: SfSponsorDetail;
  basePath?: string;
}

const isVideo = (m: { contentType?: string | null; fileUrl?: string | null }) =>
  Boolean(m.contentType?.startsWith('video/') || /\.(mp4|webm|mov)(\?|$)/i.test(m.fileUrl || ''));

/** Sponsor profile: banner, details, contact links and a gallery with a viewer. */
export default function SponsorDetailView({ detail, basePath = '/sponsors' }: SponsorDetailViewProps) {
  const { cn } = useSiteFeaturesUI();
  const { sponsor, bannerUrl, gallery } = detail;
  const [bannerFailed, setBannerFailed] = useState(false);
  const [index, setIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const site = websiteHref(sponsor.websiteUrl);
  const paragraphs = (sponsor.description || '').split(/\r?\n\s*\r?\n/).map((p) => p.trim()).filter(Boolean);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (index !== null && !d.open) d.showModal();
    if (index === null && d.open) d.close();
  }, [index]);

  const step = (delta: number) => setIndex((i) => (i === null ? i : (i + delta + gallery.length) % gallery.length));
  const currentItem = index !== null ? gallery[index] : null;

  return (
    <div className={cn('root', 'sf-fg-detail', 'sf-sp-detail')} data-sf-part="sponsor-detail">
      {bannerUrl && !bannerFailed && (
        <figure className="sf-sp-banner">
          <img src={bannerUrl} alt={`${sponsor.name} banner`} onError={() => setBannerFailed(true)} />
        </figure>
      )}

      <section className={cn('card', 'sf-sp-profile')} data-sf-part="sponsor-profile">
        <div className="sf-sp-profile-head">
          <div>
            {sponsor.type && <span className="sf-badge sf-sp-type-inline">{sponsor.type}</span>}
            <h1 className={cn('title', 'sf-sp-name')}>{sponsor.name}</h1>
            {sponsor.companyName && sponsor.companyName !== sponsor.name && <p className="sf-muted sf-sp-company">{sponsor.companyName}</p>}
          </div>
          {site && (
            <a href={site} target="_blank" rel="noopener noreferrer" className="sf-button sf-sp-cta" aria-label={`Visit ${sponsor.name} website`}>
              Visit website
            </a>
          )}
        </div>
        {sponsor.tagline && <p className="sf-sp-tagline">{sponsor.tagline}</p>}
        {paragraphs.length > 0 && (
          <div className="sf-sp-about">
            <h2 className={cn('sectionHeading')}>About</h2>
            {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
          </div>
        )}
        <SponsorContactLinks sponsor={sponsor} />
      </section>

      {gallery.length > 0 && (
        <section className={cn('section')} data-sf-part="sponsor-gallery">
          <h2 className={cn('sectionHeading')}>Sponsor gallery</h2>
          <p className="sf-small sf-muted">{gallery.length} {gallery.length === 1 ? 'photo or video' : 'photos and videos'} from this partner.</p>
          <ul className="sf-fg-gallery" role="list">
            {gallery.map((m, i) => (
              <li key={m.id ?? i} className="sf-fg-gallery-item">
                <button type="button" className="sf-sp-thumb" onClick={() => setIndex(i)} aria-label={`Open ${m.title || 'media'} ${i + 1} of ${gallery.length}`}>
                  {isVideo(m) ? <video src={m.fileUrl || undefined} muted preload="metadata" /> : <img src={m.fileUrl || ''} alt={m.altText || m.title || `${sponsor.name} media`} loading="lazy" />}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <dialog ref={dialogRef} className={cn('card', 'sf-sp-viewer')} onClose={() => setIndex(null)} aria-label="Sponsor gallery viewer">
        {currentItem && (
          <>
            <button type="button" className="sf-team-close" onClick={() => setIndex(null)} aria-label="Close">×</button>
            <div className="sf-sp-viewer-media">
              {isVideo(currentItem) ? (
                <video src={currentItem.fileUrl || undefined} controls autoPlay />
              ) : (
                <img src={currentItem.fileUrl || ''} alt={currentItem.altText || currentItem.title || `${sponsor.name} media`} />
              )}
            </div>
            {gallery.length > 1 && (
              <div className="sf-fg-pager">
                <button type="button" className="sf-button" onClick={() => step(-1)}>Previous</button>
                <span className="sf-small">{(index ?? 0) + 1} of {gallery.length}</span>
                <button type="button" className="sf-button" onClick={() => step(1)}>Next</button>
              </div>
            )}
          </>
        )}
      </dialog>

      <div className="sf-sp-back">
        <Link href={basePath} className="sf-button">View all sponsors</Link>
      </div>
    </div>
  );
}
