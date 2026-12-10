import 'server-only';

import type { SfBackend, SfResponse } from '@adwiise/site-features/core';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl, getTenantId } from '@/lib/env';

/**
 * Shared SfBackend for @adwiise/site-features data loaders on this hub.
 * JWT + X-Tenant-ID come from fetchWithJwtRetry; tenantId() is the env tenant.
 */
export function sfBackend(): SfBackend {
  return {
    tenantId: () => getTenantId(),
    request: async <T = unknown>(
      path: string,
      init?: { method?: string; body?: unknown; contentType?: string },
    ): Promise<SfResponse<T>> => {
      const method = init?.method || 'GET';
      const headers: Record<string, string> = {};
      if (init?.body !== undefined) {
        headers['Content-Type'] = init.contentType || 'application/json';
      }
      const res = await fetchWithJwtRetry(`${getApiBaseUrl()}${path}`, {
        method,
        headers,
        body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
        cache: 'no-store',
      });
      const totalHeader = res.headers.get('x-total-count') || res.headers.get('X-Total-Count');
      const text = await res.text();
      let data: T | null = null;
      if (text) {
        try {
          data = JSON.parse(text) as T;
        } catch {
          /* non-JSON body */
        }
      }
      return {
        ok: res.ok,
        status: res.status,
        data,
        total: totalHeader != null && totalHeader !== '' ? Number(totalHeader) : null,
        text: res.ok ? undefined : text,
      };
    },
  };
}
