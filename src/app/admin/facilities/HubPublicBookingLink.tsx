'use client';

import { useEffect, useState } from 'react';
import { useAdminTenantId } from '@/app/admin/AdminTenantContext';
import { getHubFacilityBookingLinkAction } from '@/lib/site-features/facilityRentalsActions';

/**
 * Copyable hub-hosted public booking link ({app origin}/t/{tenantId}/facilities) for the tenant
 * selected in the admin bar. Shown only for a concrete tenant that passes the same gate as the
 * public page (exists, website not suspended, at least one public + active space).
 */
export default function HubPublicBookingLink() {
  const tenantId = useAdminTenantId();
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setUrl(null);
    setCopied(false);
    if (!tenantId || tenantId === '__all__') return;
    getHubFacilityBookingLinkAction(tenantId)
      .then((res) => {
        if (!cancelled) setUrl(res.url);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  if (!url) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mb-8 rounded-xl border border-teal-200 bg-teal-50 p-4">
      <div className="text-sm font-semibold text-teal-900">Public booking link</div>
      <p className="mt-1 text-sm text-teal-800">
        For tenants without their own website: share this hub page so visitors can browse public spaces and send
        booking requests. Requests appear below as REQUESTED.
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          readOnly
          value={url}
          aria-label="Public booking link"
          onFocus={(e) => e.currentTarget.select()}
          className="w-full flex-1 rounded-lg border border-teal-300 bg-white px-3 py-2 font-mono text-sm text-gray-800"
        />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={copy}
            className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
          >
            {copied ? 'Copied' : 'Copy link'}
          </button>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-teal-300 bg-white px-4 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-100"
          >
            Open
          </a>
        </div>
      </div>
    </div>
  );
}
