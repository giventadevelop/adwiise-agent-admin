'use client';

import { useEffect, useState } from 'react';
import { isEventIdParam } from './links';

/**
 * Turns the /events/[id] route param into a numeric event id.
 * - "86" -> "86" right away (old id links keep working).
 * - "new-years-eve-2026" -> looks the slug up through the site's tenant-scoped proxy
 *   (GET {proxyBase}/event-details?slug.equals=...) and returns the event id.
 * Returns undefined while the lookup runs. When no event has that slug it returns the raw
 * param, so the page's normal "event not found" handling applies.
 */
export function useResolvedEventId(
  param: string | string[] | undefined | null,
  options?: { proxyBase?: string },
): string | undefined {
  const raw = Array.isArray(param) ? param[0] : param ?? undefined;
  let value: string | undefined = raw;
  try {
    value = raw ? decodeURIComponent(raw) : undefined;
  } catch {
    value = raw;
  }
  const [resolved, setResolved] = useState<string | undefined>(isEventIdParam(value) ? value : undefined);
  const proxyBase = options?.proxyBase ?? '/api/proxy';

  useEffect(() => {
    if (!value) {
      setResolved(undefined);
      return;
    }
    if (isEventIdParam(value)) {
      setResolved(value);
      return;
    }
    let cancelled = false;
    setResolved(undefined);
    const qs = new URLSearchParams({ 'slug.equals': value.toLowerCase(), size: '1' });
    fetch(`${proxyBase}/event-details?${qs.toString()}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((list: unknown) => {
        if (cancelled) return;
        const first = Array.isArray(list) ? (list[0] as { id?: number | string } | undefined) : undefined;
        setResolved(first?.id != null ? String(first.id) : value);
      })
      .catch(() => {
        if (!cancelled) setResolved(value);
      });
    return () => {
      cancelled = true;
    };
  }, [value, proxyBase]);

  return resolved;
}
