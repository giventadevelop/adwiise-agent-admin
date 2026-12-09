import React from 'react';
import Link from 'next/link';

export type CompetitionNavActive =
  | 'hub'
  | 'register'
  | 'catalog'
  | 'winners'
  | 'rules'
  | 'my-registrations';

interface Props {
  eventId: string;
  active: CompetitionNavActive;
  registrationOpen?: boolean;
  LinkComponent?: React.ElementType;
}

function IconUserPlus() {
  return (
    <svg className="sf-competition-nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
      />
    </svg>
  );
}

function IconBook() {
  return (
    <svg className="sf-competition-nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
      />
    </svg>
  );
}

function IconTrophy() {
  return (
    <svg className="sf-competition-nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9 12l2 2 4-4M8 21h8m-4-4v4m7-14V5a2 2 0 00-2-2H7a2 2 0 00-2 2v2m14 0a4 4 0 01-4 4H7a4 4 0 01-4-4m14 0H5"
      />
    </svg>
  );
}

function IconDocument() {
  return (
    <svg className="sf-competition-nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
      />
    </svg>
  );
}

function IconClipboard() {
  return (
    <svg className="sf-competition-nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
      />
    </svg>
  );
}

type NavTone = 'register' | 'catalog' | 'winners' | 'rules' | 'my-regs';

const ITEMS: Array<{
  key: Exclude<CompetitionNavActive, 'hub'>;
  tone: NavTone;
  label: string;
  href: (base: string) => string;
  icon: React.ReactNode;
  onlyWhenOpen?: boolean;
}> = [
  {
    key: 'register',
    tone: 'register',
    label: 'Register',
    href: (base) => `${base}/register`,
    icon: <IconUserPlus />,
    onlyWhenOpen: true,
  },
  {
    key: 'catalog',
    tone: 'catalog',
    label: 'Catalogs',
    href: (base) => `${base}/catalog`,
    icon: <IconBook />,
  },
  {
    key: 'winners',
    tone: 'winners',
    label: 'View results',
    href: (base) => `${base}/winners`,
    icon: <IconTrophy />,
  },
  {
    key: 'rules',
    tone: 'rules',
    label: 'Rules & info',
    href: (base) => `${base}/rules`,
    icon: <IconDocument />,
  },
  {
    key: 'my-registrations',
    tone: 'my-regs',
    label: 'My registrations',
    href: (base) => `${base}/my-registrations`,
    icon: <IconClipboard />,
  },
];

export default function CompetitionNav({
  eventId,
  active,
  registrationOpen = false,
  LinkComponent = Link,
}: Props) {
  const NavLink = LinkComponent;
  const base = `/events/${eventId}/competitions`;

  return (
    <nav className="sf-competition-nav" aria-label="Competition sections">
      {ITEMS.filter((item) => !item.onlyWhenOpen || registrationOpen).map((item) => {
        const isActive = active === item.key;
        return (
          <NavLink
            key={item.key}
            href={item.href(base)}
            className={`sf-competition-nav-link sf-competition-nav-link--${item.tone}${
              isActive ? ' is-active' : ''
            }`}
            aria-current={isActive ? 'page' : undefined}
          >
            <span className="sf-competition-nav-icon-wrap">{item.icon}</span>
            <span className="sf-competition-nav-label">{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
