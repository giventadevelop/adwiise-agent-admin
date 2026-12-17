'use client';

import React, { useEffect, useState } from 'react';
import type { TenantContactDTO } from '@/types';

interface AdditionalContactsSectionProps {
  heading?: string;
  className?: string;
}

/**
 * Read-only public section displaying active, public department/additional contacts
 * fetched from the same-origin proxy. Renders nothing when no rows exist.
 */
export default function AdditionalContactsSection({
  heading = 'Additional Contacts',
  className = '',
}: AdditionalContactsSectionProps) {
  const [contacts, setContacts] = useState<TenantContactDTO[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadContacts() {
      try {
        const res = await fetch(
          '/api/proxy/tenant-contacts?isActive.equals=true&isPublic.equals=true&sort=priorityRanking,asc&size=50',
          {
            method: 'GET',
            headers: { Accept: 'application/json' },
            cache: 'no-store',
          }
        );
        if (!res.ok) return;
        const data = await res.json();
        const rows: TenantContactDTO[] = Array.isArray(data)
          ? data
          : data && typeof data === 'object' && Array.isArray(data.content)
          ? data.content
          : [];
        if (!cancelled) {
          setContacts(rows);
        }
      } catch {
        // Graceful degradation on public page
      } finally {
        if (!cancelled) setLoaded(true);
      }
    }

    void loadContacts();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!loaded || contacts.length === 0) {
    return null;
  }

  return (
    <section className={className || 'aa-card aa-card-cream'} aria-label={heading}>
      <h2>{heading}</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
        {contacts.map((contact) => (
          <div
            key={contact.id ?? `${contact.departmentName}-${contact.email ?? contact.phone ?? ''}`}
            className="rounded-xl border border-black/10 bg-white/80 p-4 space-y-1.5"
          >
            <h3 className="text-base font-semibold text-gray-900">{contact.departmentName}</h3>
            {contact.contactPersonName && (
              <p className="text-sm text-gray-700 font-medium">{contact.contactPersonName}</p>
            )}
            {contact.description && <p className="text-sm text-gray-600">{contact.description}</p>}
            <ul className="text-sm text-gray-800 space-y-1 pt-1">
              {contact.email && (
                <li>
                  Email:{' '}
                  <a href={`mailto:${contact.email}`} className="underline hover:text-blue-700">
                    {contact.email}
                  </a>
                </li>
              )}
              {contact.phone && (
                <li>
                  Phone:{' '}
                  <a href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`} className="underline hover:text-blue-700">
                    {contact.phone}
                  </a>
                </li>
              )}
              {contact.tollFreePhone && (
                <li>
                  Toll-free:{' '}
                  <a
                    href={`tel:${contact.tollFreePhone.replace(/[^\d+]/g, '')}`}
                    className="underline hover:text-blue-700"
                  >
                    {contact.tollFreePhone}
                  </a>
                </li>
              )}
              {contact.whatsappUrl && (
                <li>
                  <a
                    href={contact.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-blue-700"
                  >
                    WhatsApp
                  </a>
                </li>
              )}
              {contact.chatUrl && (
                <li>
                  <a
                    href={contact.chatUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-blue-700"
                  >
                    {contact.chatLabel?.trim() || 'Chat with us'}
                  </a>
                </li>
              )}
              {contact.websiteUrl && (
                <li>
                  <a
                    href={contact.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-blue-700"
                  >
                    Help &amp; Resources
                  </a>
                </li>
              )}
              {contact.hoursText && <li className="text-gray-600">Hours: {contact.hoursText}</li>}
              {contact.address && <li className="text-gray-600">{contact.address}</li>}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
