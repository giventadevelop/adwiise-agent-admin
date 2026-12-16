'use client';

import { useState, type ReactNode } from 'react';
import Image from 'next/image';

export type AdminImageAspect = '5/2' | 'video' | 'h48';
export type AdminImageObjectFit = 'contain' | 'cover';

const ASPECT_CLASS: Record<AdminImageAspect, string> = {
  '5/2': 'aspect-[5/2]',
  video: 'aspect-video',
  h48: 'h-48',
};

const OBJECT_FIT_CLASS: Record<AdminImageObjectFit, string> = {
  contain: 'object-contain',
  cover: 'object-cover',
};

/** True for S3 / CloudFront (and similar) object URLs — enables Copy URL in the meta footer. */
export function isS3ImageUrl(url: string | null | undefined): boolean {
  if (!url?.trim()) return false;
  const value = url.trim();
  try {
    const host = new URL(value).hostname.toLowerCase();
    return (
      host.includes('amazonaws.com') ||
      host.includes('cloudfront.net') ||
      /^s3[.-]/i.test(host) ||
      host.startsWith('s3.')
    );
  } catch {
    return /amazonaws\.com|cloudfront\.net|s3[.-]/i.test(value);
  }
}

function filenameFromUrl(url: string): string | null {
  try {
    const path = new URL(url).pathname;
    const segment = path.split('/').filter(Boolean).pop();
    return segment ? decodeURIComponent(segment) : null;
  } catch {
    return null;
  }
}

/** Shared typography for image-card metadata footers (also usable outside the full card). */
export function AdminImageCardMeta({
  title,
  badge,
  filename,
  href,
  openLabel = 'Open image',
  meta,
  className = '',
}: {
  title?: ReactNode;
  badge?: ReactNode;
  filename?: string | null;
  href?: string | null;
  openLabel?: string;
  meta?: ReactNode;
  className?: string;
}) {
  const [copyFeedback, setCopyFeedback] = useState<'idle' | 'copied' | 'error'>('idle');
  const resolvedFilename =
    (filename && filename.trim()) || (href ? filenameFromUrl(href) : null) || null;
  const canCopyS3Url = isS3ImageUrl(href);

  const handleCopyUrl = async () => {
    if (!href?.trim() || !canCopyS3Url) return;
    try {
      await navigator.clipboard.writeText(href.trim());
      setCopyFeedback('copied');
      window.setTimeout(() => setCopyFeedback('idle'), 2000);
    } catch {
      setCopyFeedback('error');
      window.setTimeout(() => setCopyFeedback('idle'), 2000);
    }
  };

  return (
    <div className={`bg-slate-50 border-t border-slate-200 p-3.5 space-y-2.5 ${className}`.trim()}>
      {(title || badge) && (
        <div className="flex items-start justify-between gap-2 min-w-0">
          {title != null && title !== '' ? (
            <h4 className="text-sm font-bold text-slate-900 truncate min-w-0 leading-snug">{title}</h4>
          ) : (
            <span className="min-w-0" />
          )}
          {badge ? <div className="flex-shrink-0">{badge}</div> : null}
        </div>
      )}

      {resolvedFilename ? (
        <div className="space-y-1.5 min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-600/90">
            File name
          </p>
          <div className="flex items-stretch gap-2 min-w-0">
            <div
              className="min-w-0 flex-1 inline-flex items-center gap-2 rounded-lg border border-indigo-200/80 bg-indigo-50 px-2.5 py-1.5 shadow-sm"
              title={resolvedFilename}
            >
              <svg
                className="w-3.5 h-3.5 flex-shrink-0 text-indigo-500"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
              <p className="text-xs font-semibold font-mono text-indigo-950 truncate tracking-tight">
                {resolvedFilename}
              </p>
            </div>
            {canCopyS3Url ? (
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="flex-shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-100 hover:bg-blue-200 px-2.5 py-1.5 text-xs font-semibold text-blue-800 transition-all duration-200 hover:scale-105 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1"
                title={copyFeedback === 'copied' ? 'Copied!' : 'Copy S3 image URL'}
                aria-label={copyFeedback === 'copied' ? 'Copied image URL' : 'Copy S3 image URL'}
              >
                {copyFeedback === 'copied' ? (
                  <svg className="w-3.5 h-3.5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  <svg className="w-3.5 h-3.5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                    />
                  </svg>
                )}
                <span className={copyFeedback === 'copied' ? 'text-green-700' : 'text-blue-700'}>
                  {copyFeedback === 'copied' ? 'Copied' : copyFeedback === 'error' ? 'Failed' : 'Copy'}
                </span>
              </button>
            ) : null}
          </div>
        </div>
      ) : canCopyS3Url ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void handleCopyUrl()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-100 hover:bg-blue-200 px-2.5 py-1.5 text-xs font-semibold text-blue-800 transition-all duration-200 hover:scale-105 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1"
            title={copyFeedback === 'copied' ? 'Copied!' : 'Copy S3 image URL'}
            aria-label={copyFeedback === 'copied' ? 'Copied image URL' : 'Copy S3 image URL'}
          >
            {copyFeedback === 'copied' ? (
              <svg className="w-3.5 h-3.5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg className="w-3.5 h-3.5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                />
              </svg>
            )}
            <span className={copyFeedback === 'copied' ? 'text-green-700' : 'text-blue-700'}>
              {copyFeedback === 'copied' ? 'Copied' : 'Copy URL'}
            </span>
          </button>
        </div>
      ) : null}

      {meta ? <div className="text-xs text-slate-600 leading-relaxed">{meta}</div> : null}
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900 transition-colors duration-200 cursor-pointer"
          aria-label={openLabel}
          title={openLabel}
        >
          <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
            />
          </svg>
          {openLabel}
        </a>
      ) : null}
    </div>
  );
}

export default function AdminImagePreviewCard({
  src,
  alt,
  aspect = '5/2',
  objectFit = 'contain',
  title,
  badge,
  filename,
  href,
  openLabel,
  meta,
  footer,
  imageOverlay,
  imageContent,
  imageContainerProps,
  className = '',
  imageClassName = '',
  unoptimized = true,
  sizes = '(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw',
  useNextImage = true,
  onImageError,
}: {
  src?: string;
  alt?: string;
  aspect?: AdminImageAspect;
  objectFit?: AdminImageObjectFit;
  title?: ReactNode;
  badge?: ReactNode;
  filename?: string | null;
  href?: string | null;
  openLabel?: string;
  meta?: ReactNode;
  footer?: ReactNode;
  imageOverlay?: ReactNode;
  /** Fully custom image zone (video, YouTube thumb, placeholders). */
  imageContent?: ReactNode;
  imageContainerProps?: React.HTMLAttributes<HTMLDivElement>;
  className?: string;
  imageClassName?: string;
  unoptimized?: boolean;
  sizes?: string;
  /** When false, render a plain <img> (e.g. drag libraries that need onError hide). */
  useNextImage?: boolean;
  onImageError?: (e: React.SyntheticEvent<HTMLImageElement>) => void;
}) {
  const fitClass = OBJECT_FIT_CLASS[objectFit];
  const aspectClass = ASPECT_CLASS[aspect];
  const { className: imageContainerClassName = '', ...restImageContainerProps } =
    imageContainerProps || {};

  return (
    <div
      className={`bg-white rounded-xl border-2 border-slate-200 shadow-sm overflow-hidden flex flex-col transition-shadow duration-200 motion-safe:hover:shadow-md ${className}`.trim()}
    >
      <div
        className={`relative w-full ${aspectClass} bg-slate-100 ${imageClassName} ${imageContainerClassName}`.trim()}
        {...restImageContainerProps}
      >
        {imageContent != null ? (
          imageContent
        ) : src ? (
          useNextImage ? (
            <Image
              src={src}
              alt={alt || ''}
              fill
              className={fitClass}
              sizes={sizes}
              unoptimized={unoptimized}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={src}
              alt={alt || ''}
              className={`w-full h-full ${fitClass}`}
              onError={onImageError}
            />
          )
        ) : null}
        {imageOverlay}
      </div>

      <AdminImageCardMeta
        title={title}
        badge={badge}
        filename={filename}
        href={href}
        openLabel={openLabel}
        meta={meta}
      />

      {footer ? <div className="px-3.5 pb-3.5 pt-0 bg-slate-50">{footer}</div> : null}
    </div>
  );
}
