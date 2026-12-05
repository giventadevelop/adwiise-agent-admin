'use client';

import React, { createContext, useContext, useMemo } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';

/**
 * Named parts of the shared features. Each part always renders its `sf-<part>` class
 * (the stable CSS hook) and, when a site passes one, the site's own extra classes.
 */
export type SfPart =
  | 'root'
  | 'flyer'
  | 'card'
  | 'title'
  | 'section'
  | 'sectionHeading'
  | 'ticketRow'
  | 'price'
  | 'qtyButton'
  | 'summaryRow'
  | 'label'
  | 'input'
  | 'methodOption'
  | 'payTo'
  | 'alert'
  | 'notice'
  | 'submitButton'
  | 'statusCard'
  | 'detailsGrid'
  | 'table';

export interface SfSubmitButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  busy?: boolean;
  children: ReactNode;
}

export interface SfLocationProps {
  location: string;
}

/** Building blocks a site can replace with its own design-system components. */
export interface SfComponents {
  SubmitButton: (props: SfSubmitButtonProps) => ReactNode;
  LocationDisplay: (props: SfLocationProps) => ReactNode;
}

export interface SiteFeaturesUI {
  /** Extra classes per part, added after the package's `sf-*` hook class. */
  classNames?: Partial<Record<SfPart, string>>;
  /** Replacement components (level 4 of the theming contract). */
  components?: Partial<SfComponents>;
}

function DefaultSubmitButton({ busy, children, className, ...rest }: SfSubmitButtonProps) {
  return (
    <button {...rest} className={className} aria-busy={busy || undefined}>
      <span className="sf-submit-icon" aria-hidden="true">
        {busy ? (
          <svg className="sf-spin" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" opacity="0.25" />
            <path fill="currentColor" opacity="0.75" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        )}
      </span>
      <span>{children}</span>
    </button>
  );
}

function DefaultLocationDisplay({ location }: SfLocationProps) {
  return <>{location}</>;
}

const DEFAULT_COMPONENTS: SfComponents = {
  SubmitButton: DefaultSubmitButton,
  LocationDisplay: DefaultLocationDisplay,
};

const SiteFeaturesContext = createContext<SiteFeaturesUI>({});

/**
 * Optional. A site mounts this (from one of its own 'use client' files) to pass extra
 * classes or its own components into every shared feature. Without it, features use
 * the defaults and are styled only by the `--sf-*` tokens and `sf-*` hooks.
 */
export function SiteFeaturesProvider({ value, children }: { value: SiteFeaturesUI; children: ReactNode }) {
  return <SiteFeaturesContext.Provider value={value}>{children}</SiteFeaturesContext.Provider>;
}

export function useSiteFeaturesUI() {
  const ui = useContext(SiteFeaturesContext);
  return useMemo(() => {
    const components: SfComponents = { ...DEFAULT_COMPONENTS, ...(ui.components || {}) };
    const cn = (part: SfPart, ...extra: Array<string | false | null | undefined>) =>
      cx(`sf-${part.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, ...extra, ui.classNames?.[part]);
    return { components, cn };
  }, [ui]);
}
