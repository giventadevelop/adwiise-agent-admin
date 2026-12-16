'use client';

import Link from 'next/link';
import {
  clampHeroMaxDisplayCount,
  parseTenantDefaultHeroSlides,
  resolveTenantDefaultHeroUrlsForPreview,
  type DefaultHeroDisplayMode,
} from '@/lib/hero/defaultHeroImages';
import { AdminViewField } from '@/components/admin/AdminViewSectionCard';
import AdminImagePreviewCard from '@/components/admin/AdminImagePreviewCard';

interface TenantDefaultHeroViewProps {
  settingsId: number;
  displayEventHeroImages?: boolean;
  defaultHeroImageUrlsJson?: string | null;
  defaultHeroDisplayMode?: DefaultHeroDisplayMode | string | null;
  defaultHeroIncludeWithEvents?: boolean;
  defaultHeroMaxDisplayCount?: number | null;
}

function displayModeLabel(mode: DefaultHeroDisplayMode | string | undefined): string {
  switch (mode) {
    case 'slideshow':
      return 'Slideshow (ordered rotation)';
    case 'random':
      return 'Random (shuffle each visit)';
    case 'single':
      return 'Single (first slide only)';
    default:
      return mode || 'Slideshow (ordered rotation)';
  }
}

function StatusBadge({ enabled, enabledLabel, disabledLabel }: { enabled: boolean; enabledLabel: string; disabledLabel: string }) {
  return enabled ? (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
      <svg className="w-5 h-5 mr-1 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
      </svg>
      {enabledLabel}
    </span>
  ) : (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
      <svg className="w-5 h-5 mr-1 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
      </svg>
      {disabledLabel}
    </span>
  );
}

export default function TenantDefaultHeroView({
  settingsId,
  displayEventHeroImages,
  defaultHeroImageUrlsJson,
  defaultHeroDisplayMode,
  defaultHeroIncludeWithEvents,
  defaultHeroMaxDisplayCount,
}: TenantDefaultHeroViewProps) {
  const slides = parseTenantDefaultHeroSlides({
    defaultHeroImageUrlsJson: defaultHeroImageUrlsJson ?? undefined,
  });
  const activeCount = slides.filter((s) => s.active).length;
  const maxDisplay = clampHeroMaxDisplayCount(defaultHeroMaxDisplayCount);
  const previewUrls = resolveTenantDefaultHeroUrlsForPreview(slides, maxDisplay);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="text-lg font-medium text-gray-900">Homepage Hero</h3>
        <Link
          href={`/admin/tenant-management/settings/${settingsId}/edit?tab=homepageHero`}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-100 hover:bg-teal-200 px-4 py-2 text-sm font-semibold text-teal-700 transition-all duration-300 hover:scale-105"
          title="Edit homepage hero settings"
          aria-label="Edit homepage hero settings"
        >
          <svg className="w-5 h-5 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
            />
          </svg>
          Edit hero settings
        </Link>
      </div>

      <div className="bg-teal-50 border border-teal-200 rounded-lg p-4">
        <dl className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
          <AdminViewField label="Show event hero images">
            <StatusBadge
              enabled={displayEventHeroImages ?? true}
              enabledLabel="Enabled"
              disabledLabel="Disabled"
            />
            <p className="mt-1 text-xs text-gray-600 font-normal">
              When enabled, upcoming events with hero media appear in the homepage slideshow.
            </p>
          </AdminViewField>
          <AdminViewField label="Show default hero slides">
            <StatusBadge
              enabled={defaultHeroIncludeWithEvents ?? true}
              enabledLabel="Enabled"
              disabledLabel="Disabled"
            />
          </AdminViewField>
          <AdminViewField label="Display mode">
            {displayModeLabel(defaultHeroDisplayMode ?? 'slideshow')}
          </AdminViewField>
          <AdminViewField label="Images in homepage rotation">
            Up to {maxDisplay} {maxDisplay === 1 ? 'image' : 'images'}
          </AdminViewField>
          <AdminViewField label="Slide library">
            {slides.length} total · {activeCount} active
          </AdminViewField>
          <AdminViewField label="Homepage preview pool">
            {previewUrls.length} {previewUrls.length === 1 ? 'image' : 'images'}
          </AdminViewField>
        </dl>
      </div>

      {slides.length > 0 ? (
        <div>
          <h4 className="text-md font-medium text-gray-900 mb-4">Default hero slides</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {slides.map((slide, index) => (
              <AdminImagePreviewCard
                key={`${slide.url}-${index}`}
                src={slide.url}
                alt={slide.fileName || `Hero slide ${index + 1}`}
                aspect="5/2"
                objectFit="contain"
                title={`Slide ${index + 1}`}
                badge={
                  <StatusBadge
                    enabled={Boolean(slide.active)}
                    enabledLabel="Active"
                    disabledLabel="Inactive"
                  />
                }
                filename={slide.fileName}
                href={slide.url}
              />
            ))}
          </div>
        </div>
      ) : (
        <p className="text-sm text-gray-500">
          No default hero slides configured. The homepage uses event hero media or the platform fallback image.
        </p>
      )}
    </div>
  );
}
