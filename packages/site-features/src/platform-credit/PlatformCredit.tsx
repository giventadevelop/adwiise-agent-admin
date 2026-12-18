import type { CSSProperties, ReactNode } from 'react';

const GIVENTA_URL = 'https://www.giventa.com';
const ADWIISE_URL = 'https://www.adwiiseagent.ai';

/** Absolute hub URLs so satellites need no local logo copies. */
export const DEFAULT_GIVENTA_LOGO_SRC =
  'https://www.adwiiseagent.ai/images/adwiise-agent/giventa-logo.png';
export const DEFAULT_ADWIISE_LOGO_SRC =
  'https://www.adwiiseagent.ai/images/adwiise-agent/new-logo/adwiise-agent-mark-transparent.png';

export type PlatformCreditVariant = 'onDark' | 'onLight';
export type PlatformCreditAlign = 'start' | 'center';

export type PlatformCreditProps = {
  /** Footer background: dark (hub/admin) or light (many satellite cream footers). */
  variant?: PlatformCreditVariant;
  /** Horizontal alignment of the credit block. */
  align?: PlatformCreditAlign;
  className?: string;
  style?: CSSProperties;
  giventaLogoSrc?: string;
  adwiiseLogoSrc?: string;
  /** Extra content below the URL line (rarely needed). */
  children?: ReactNode;
};

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/**
 * Dual platform credit: Giventa Inc (parent) + Adwiise Agent (AI hosting).
 * Drop-in replacement for the old “Powered by Giventa Inc., USA / www.giventa.com” strip.
 */
export function PlatformCredit({
  variant = 'onDark',
  align = 'start',
  className,
  style,
  giventaLogoSrc = DEFAULT_GIVENTA_LOGO_SRC,
  adwiiseLogoSrc = DEFAULT_ADWIISE_LOGO_SRC,
  children,
}: PlatformCreditProps) {
  const onDark = variant === 'onDark';
  const quiet = onDark ? 'text-gray-500' : 'text-gray-600';
  const link = onDark
    ? 'text-gray-400 hover:text-gray-200'
    : 'text-gray-700 hover:text-gray-900';
  const logoPlate = onDark ? 'bg-white' : 'bg-white border border-gray-200';

  return (
    <div
      className={cx(
        'sf-platform-credit flex flex-col gap-2',
        align === 'center' ? 'items-center text-center' : 'items-start text-left',
        className
      )}
      style={style}
      data-testid="platform-credit"
    >
      <div
        className={cx(
          'flex flex-wrap items-center gap-3',
          align === 'center' ? 'justify-center' : 'justify-start'
        )}
      >
        <a
          href={GIVENTA_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={cx('inline-flex items-center rounded-lg px-2.5 py-1.5', logoPlate)}
          title="Giventa Inc., USA"
          aria-label="Giventa Inc., USA — www.giventa.com"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- absolute CDN URLs; no Next Image config required on satellites */}
          <img
            src={giventaLogoSrc}
            alt="Giventa"
            width={120}
            height={30}
            className="h-7 w-auto"
            loading="lazy"
            decoding="async"
          />
        </a>
        <a
          href={ADWIISE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={cx('inline-flex items-center rounded-lg px-2.5 py-1.5', logoPlate)}
          title="Adwiise Agent"
          aria-label="Adwiise Agent — www.adwiiseagent.ai"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={adwiiseLogoSrc}
            alt="Adwiise Agent"
            width={36}
            height={36}
            className="h-8 w-8 object-contain"
            loading="lazy"
            decoding="async"
          />
        </a>
      </div>

      <p className={cx('font-inter text-[11px] md:text-xs leading-snug', quiet)}>
        Powered by{' '}
        <a
          href={GIVENTA_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={cx(link, 'underline-offset-2 hover:underline')}
        >
          Giventa Inc., USA
        </a>
        {' · '}
        Hosted on{' '}
        <a
          href={ADWIISE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={cx(link, 'underline-offset-2 hover:underline')}
        >
          Adwiise Agent
        </a>
      </p>

      <p className={cx('font-inter text-[11px] md:text-xs leading-snug', quiet)}>
        <a
          href={GIVENTA_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={cx(link, 'underline-offset-2 hover:underline')}
        >
          www.giventa.com
        </a>
        {' · '}
        <a
          href={ADWIISE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={cx(link, 'underline-offset-2 hover:underline')}
        >
          www.adwiiseagent.ai
        </a>
      </p>

      {children}
    </div>
  );
}
