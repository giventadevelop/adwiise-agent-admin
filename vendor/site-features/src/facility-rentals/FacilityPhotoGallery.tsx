'use client';

import { useCallback, useEffect, useState } from 'react';
import type { SfFacilityAlbumMedia } from './types';

/**
 * Album thumbnails for a facility space.
 * - Hover / keyboard focus (mouse devices): a larger floating preview next to the thumbnail.
 * - Click / Enter: full-size lightbox with previous / next, arrow keys and Esc.
 */
export default function FacilityPhotoGallery({
  photos,
  spaceName,
  maxThumbs = 6,
}: {
  photos: SfFacilityAlbumMedia[];
  spaceName: string;
  /** Thumbnails shown in the strip; the rest open from the "+N more" tile in the viewer. */
  maxThumbs?: number;
}) {
  const [hover, setHover] = useState<{ index: number; top: number; left: number } | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const count = photos.length;

  const alt = (m: SfFacilityAlbumMedia, i: number) => m.altText || m.title || `${spaceName} photo ${i + 1}`;

  const showHover = (index: number, el: HTMLElement) => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia && !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const r = el.getBoundingClientRect();
    const w = 340;
    const h = 230;
    let left = r.left + r.width / 2 - w / 2;
    left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
    let top = r.top - h - 10;
    if (top < 8) top = r.bottom + 10;
    setHover({ index, top, left });
  };

  const step = useCallback(
    (delta: number) => setOpen((i) => (i == null ? i : (i + delta + count) % count)),
    [count]
  );

  useEffect(() => {
    if (open == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, step]);

  if (!count) return null;
  const current = open != null ? photos[open] : null;
  const hovered = hover != null ? photos[hover.index] : null;

  return (
    <>
      <ul className="sf-fr-photo-strip" data-sf-part="space-photo-strip">
        {photos.slice(0, maxThumbs).map((m, i) => (
          <li key={m.id ?? i}>
            <button
              type="button"
              className="sf-fr-photo-thumb"
              aria-label={`View photo ${i + 1} of ${count}${m.title ? `: ${m.title}` : ''}`}
              onMouseEnter={(e) => showHover(i, e.currentTarget)}
              onMouseLeave={() => setHover(null)}
              onFocus={(e) => showHover(i, e.currentTarget)}
              onBlur={() => setHover(null)}
              onClick={() => {
                setHover(null);
                setOpen(i);
              }}
            >
              <img src={m.fileUrl} alt={alt(m, i)} loading="lazy" referrerPolicy="no-referrer" />
            </button>
          </li>
        ))}
        {count > maxThumbs ? (
          <li>
            <button
              type="button"
              className="sf-fr-photo-thumb sf-fr-photo-more"
              aria-label={`View all ${count} photos`}
              onClick={() => {
                setHover(null);
                setOpen(maxThumbs);
              }}
            >
              <img src={photos[maxThumbs].fileUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />
              <span className="sf-fr-photo-more-label">+{count - maxThumbs} more</span>
            </button>
          </li>
        ) : null}
      </ul>

      {hovered && hover && open == null ? (
        <div
          className="sf-fr-photo-hover"
          style={{ top: hover.top, left: hover.left }}
          aria-hidden="true"
          data-sf-part="space-photo-hover"
        >
          <img src={hovered.fileUrl} alt="" referrerPolicy="no-referrer" />
          {hovered.title ? <span className="sf-fr-photo-hover-title">{hovered.title}</span> : null}
        </div>
      ) : null}

      {current && open != null ? (
        <div
          className="sf-fr-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${spaceName} photos`}
          data-sf-part="space-photo-lightbox"
          onClick={() => setOpen(null)}
        >
          <figure className="sf-fr-lightbox-figure" onClick={(e) => e.stopPropagation()}>
            <img src={current.fileUrl} alt={alt(current, open)} referrerPolicy="no-referrer" />
            <figcaption className="sf-fr-lightbox-caption">
              <span>
                {current.title || spaceName} · {open + 1} / {count}
              </span>
              <a href={current.fileUrl} target="_blank" rel="noopener noreferrer">
                Open full size
              </a>
            </figcaption>
          </figure>
          {count > 1 ? (
            <>
              <button
                type="button"
                className="sf-fr-lightbox-nav sf-fr-lightbox-nav--prev"
                aria-label="Previous photo"
                onClick={(e) => {
                  e.stopPropagation();
                  step(-1);
                }}
              >
                ‹ <span>Prev</span>
              </button>
              <button
                type="button"
                className="sf-fr-lightbox-nav sf-fr-lightbox-nav--next"
                aria-label="Next photo"
                onClick={(e) => {
                  e.stopPropagation();
                  step(1);
                }}
              >
                <span>Next</span> ›
              </button>
            </>
          ) : null}
          <button
            type="button"
            className="sf-fr-lightbox-close"
            aria-label="Close photo viewer"
            onClick={() => setOpen(null)}
          >
            ✕ <span>Close</span>
          </button>
        </div>
      ) : null}
    </>
  );
}
