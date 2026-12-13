'use client';

import { useEffect, useState } from 'react';
import { useAdminTenantId } from '@/app/admin/AdminTenantContext';
import { getHubFacilityBookingLinkAction } from '@/lib/site-features/facilityRentalsActions';

/** Copy / Open for one public space: `{catalogUrl}/{slug}`. */
export function SpaceHubPublicLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  let path = url;
  try {
    path = new URL(url).pathname;
  } catch {
    path = url;
  }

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
    <div className="mt-1.5 flex flex-col gap-1">
      <span className="font-mono text-xs text-teal-800 break-all">{path}</span>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={copy}
          className="rounded-md bg-teal-600 px-2 py-1 text-xs font-semibold text-white hover:bg-teal-700"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-md border border-teal-300 bg-white px-2 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100"
        >
          Open
        </a>
      </div>
    </div>
  );
}

/**
 * Copyable hub-hosted public booking link ({app origin}/t/{tenantId}/facilities) for the tenant
 * selected on Admin Home. Shown only for a concrete tenant that passes the same gate as the
 * public page (exists, website not suspended, at least one public + active space).
 * Before the tenant has a public + active space, an info notice says the link appears once one is
 * created (re-checked every 15 seconds and when the window regains focus).
 */
export default function HubPublicBookingLink() {
  const tenantId = useAdminTenantId();
  const [url, setUrl] = useState<string | null>(null);
  const [needsSpace, setNeedsSpace] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setUrl(null);
    setNeedsSpace(false);
    setCopied(false);
    if (!tenantId || tenantId === '__all__') return;
    const load = () =>
      getHubFacilityBookingLinkAction(tenantId)
        .then((res) => {
          if (cancelled) return;
          setUrl(res.url);
          setNeedsSpace(!res.url && res.reason === 'no-public-spaces');
        })
        .catch(() => {
          if (!cancelled) {
            setUrl(null);
            setNeedsSpace(false);
          }
        });
    void load();
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  // While waiting for the first space, re-check so the link appears without a page reload.
  useEffect(() => {
    if (!needsSpace || !tenantId) return;
    let cancelled = false;
    const recheck = () => {
      getHubFacilityBookingLinkAction(tenantId)
        .then((res) => {
          if (cancelled || !res.url) return;
          setUrl(res.url);
          setNeedsSpace(false);
        })
        .catch(() => undefined);
    };
    const timer = window.setInterval(recheck, 15000);
    window.addEventListener('focus', recheck);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', recheck);
    };
  }, [needsSpace, tenantId]);

  if (!url && needsSpace) {
    return (
      <div role="status" className="mb-8 flex gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4">
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 h-5 w-5 flex-none text-sky-600">
          <path
            fillRule="evenodd"
            d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
            clipRule="evenodd"
          />
        </svg>
        <div>
          <div className="text-sm font-semibold text-sky-900">Public booking link not available yet</div>
          <p className="mt-1 text-sm text-sky-800">
            A public booking link for this tenant will be available here once at least one space is created. Add a
            space in the <span className="font-semibold">Spaces</span> tab and keep it active and public (new spaces
            are both by default). The link then appears here, ready to copy.
          </p>
        </div>
      </div>
    );
  }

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
