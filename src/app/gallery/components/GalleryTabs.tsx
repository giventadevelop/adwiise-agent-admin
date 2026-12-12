'use client';

import type { CSSProperties } from 'react';

interface GalleryTabsProps {
  activeTab: 'albums' | 'events';
  onTabChange: (tab: 'albums' | 'events') => void;
  albumsCount: number;
  eventsCount: number;
  loading?: boolean;
}

export function GalleryTabs({
  activeTab,
  onTabChange,
  albumsCount,
  eventsCount,
  loading = false,
}: GalleryTabsProps) {
  // Disable tabs only if count is 0 and not loading (to allow initial load)
  const albumsDisabled = albumsCount === 0 && !loading;
  const eventsDisabled = eventsCount === 0 && !loading;

  const activeStyle: CSSProperties = {
    background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.98) 0%, rgba(255, 255, 255, 0.95) 100%)',
    borderRadius: '12px 12px 0 0',
    marginBottom: '-2px',
    boxShadow: `
      inset 0 2px 4px rgba(255, 255, 255, 0.9),
      inset 0 -1px 2px rgba(0, 0, 0, 0.05),
      0 -2px 4px rgba(59, 130, 246, 0.2),
      0 2px 4px rgba(59, 130, 246, 0.15),
      0 0 0 1px rgba(59, 130, 246, 0.15)
    `,
    border: '2px solid',
    borderColor: 'rgba(59, 130, 246, 0.25)',
    borderBottom: '2px solid rgba(255, 255, 255, 0.98)',
  };

  const inactiveStyle: CSSProperties = {
    background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.6) 0%, rgba(249, 250, 251, 0.6) 100%)',
    borderRadius: '10px 10px 0 0',
    marginBottom: '0',
    boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.05)',
    border: '1px solid rgba(59, 130, 246, 0.15)',
    borderBottom: 'none',
  };

  const albumsDisabledStyle: CSSProperties = {
    background: 'linear-gradient(135deg, rgba(254, 243, 199, 0.5) 0%, rgba(251, 191, 36, 0.3) 100%)',
    borderRadius: '10px 10px 0 0',
    marginBottom: '0',
    boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.05)',
    border: '1px solid rgba(251, 191, 36, 0.4)',
    borderBottom: 'none',
  };

  const eventsDisabledStyle: CSSProperties = {
    background: 'linear-gradient(135deg, rgba(243, 244, 246, 0.4) 0%, rgba(229, 231, 235, 0.4) 100%)',
    borderRadius: '10px 10px 0 0',
    marginBottom: '0',
    boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.05)',
    border: '1px solid rgba(209, 213, 219, 0.3)',
    borderBottom: 'none',
  };

  return (
    <div className="mb-8 w-full max-w-full min-w-0 overflow-x-hidden">
      <div className="relative flex flex-wrap items-end gap-1 w-full min-w-0">
        <button
          onClick={() => {
            if (!albumsDisabled) {
              onTabChange('albums');
            }
          }}
          disabled={albumsDisabled}
          className={`relative min-w-0 flex-1 sm:flex-none font-heading font-bold text-sm sm:text-base transition-all duration-300 px-3 py-2.5 sm:px-6 sm:py-3 ${
            activeTab === 'albums'
              ? 'text-blue-700 z-10'
              : albumsDisabled
              ? 'text-orange-500 cursor-not-allowed z-0'
              : 'text-gray-700 hover:text-gray-900 z-0'
          }`}
          style={
            activeTab === 'albums'
              ? activeStyle
              : albumsDisabled
              ? albumsDisabledStyle
              : inactiveStyle
          }
          type="button"
          aria-label="Albums Gallery"
          aria-disabled={albumsDisabled}
        >
          <span className="flex items-center justify-center gap-1.5 sm:gap-2 min-w-0">
            <span className="tracking-wide truncate sm:hidden">Albums</span>
            <span className="tracking-wide hidden sm:inline">Albums Gallery</span>
            {!loading && (
              <span
                className={`shrink-0 px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-xs font-bold ${
                  albumsDisabled
                    ? 'bg-orange-100 text-orange-600'
                    : activeTab === 'albums'
                    ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-md'
                    : 'bg-gradient-to-r from-blue-100 to-purple-100 text-blue-700'
                }`}
              >
                {albumsCount}
              </span>
            )}
          </span>
        </button>

        <button
          onClick={() => {
            if (!eventsDisabled) {
              onTabChange('events');
            }
          }}
          disabled={eventsDisabled}
          className={`relative min-w-0 flex-1 sm:flex-none font-heading font-bold text-sm sm:text-base transition-all duration-300 px-3 py-2.5 sm:px-6 sm:py-3 ${
            activeTab === 'events'
              ? 'text-blue-700 z-10'
              : eventsDisabled
              ? 'text-gray-400 cursor-not-allowed z-0'
              : 'text-gray-700 hover:text-gray-900 z-0'
          }`}
          style={
            activeTab === 'events'
              ? activeStyle
              : eventsDisabled
              ? eventsDisabledStyle
              : inactiveStyle
          }
          type="button"
          aria-label="Event Based Galleries"
          aria-disabled={eventsDisabled}
        >
          <span className="flex items-center justify-center gap-1.5 sm:gap-2 min-w-0">
            <span className="tracking-wide truncate sm:hidden">Events</span>
            <span className="tracking-wide hidden sm:inline">Event Based Galleries</span>
            {!loading && (
              <span
                className={`shrink-0 px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-xs font-bold ${
                  eventsDisabled
                    ? 'bg-gray-200 text-gray-400'
                    : activeTab === 'events'
                    ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-md'
                    : 'bg-gradient-to-r from-blue-100 to-purple-100 text-blue-700'
                }`}
              >
                {eventsCount}
              </span>
            )}
          </span>
        </button>
      </div>
    </div>
  );
}
