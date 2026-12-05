/**
 * Server-side access to the Adwiise backend, supplied by each site (see the site's
 * `src/lib/site-features/backend.ts`). The package builds every URL and filter itself, so
 * the query logic is identical on every satellite; the site only adds auth (JWT + X-Tenant-ID).
 */
export interface SfResponse<T = unknown> {
  ok: boolean;
  status: number;
  data: T | null;
  /** X-Total-Count header, when the backend sent one. */
  total: number | null;
  /** Raw body text when the response was not JSON or was an error. */
  text?: string;
}

export interface SfBackend {
  /** The site's tenant (from its env, never from the browser). */
  tenantId: () => string;
  /** Calls `${API_BASE_URL}${path}` with the site's JWT. `body` is sent as JSON. */
  request: <T = unknown>(path: string, init?: { method?: string; body?: unknown; contentType?: string }) => Promise<SfResponse<T>>;
}

export type SfQuery = Record<string, string | number | boolean | Array<string | number> | null | undefined>;

export function buildQuery(params: SfQuery): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === '') continue;
    if (Array.isArray(value)) value.forEach((v) => qs.append(key, String(v)));
    else qs.append(key, String(value));
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}

/** Backend list responses can be an array, a Spring page ({content}) or HAL ({_embedded}). */
export function asList<T>(data: unknown, embeddedKey?: string): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object') {
    const o = data as Record<string, unknown>;
    if (Array.isArray(o.content)) return o.content as T[];
    const emb = o._embedded as Record<string, unknown> | undefined;
    if (emb) {
      if (embeddedKey && Array.isArray(emb[embeddedKey])) return emb[embeddedKey] as T[];
      const first = Object.values(emb).find(Array.isArray);
      if (first) return first as T[];
    }
  }
  return [];
}

/** GET a tenant-scoped list. Adds `tenantId.equals` and never throws. */
export async function getList<T>(backend: SfBackend, path: string, params: SfQuery = {}): Promise<{ items: T[]; total: number }> {
  try {
    const res = await backend.request(`${path}${buildQuery({ ...params, 'tenantId.equals': backend.tenantId() })}`);
    if (!res.ok) return { items: [], total: 0 };
    const items = asList<T>(res.data);
    return { items, total: res.total ?? items.length };
  } catch (error) {
    console.error(`[site-features] GET ${path} failed`, error);
    return { items: [], total: 0 };
  }
}

/** GET one record by id; null when missing or on error. */
export async function getOne<T>(backend: SfBackend, path: string): Promise<T | null> {
  try {
    const res = await backend.request<T>(path);
    return res.ok ? res.data : null;
  } catch {
    return null;
  }
}

export function todayIso(): string {
  return new Date().toISOString().split('T')[0];
}

export const SIMPLE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
