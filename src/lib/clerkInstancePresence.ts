import { clerkClient } from '@clerk/nextjs/server';
import { currentClerkEnvironment } from '@/lib/clerkEnvironment';

/** The Clerk instance this deployment's keys belong to. LOCAL and hosted dev share the test instance. */
export type ClerkInstanceEnvironment = 'PRODUCTION' | 'DEVELOPMENT';

export function currentClerkInstance(): ClerkInstanceEnvironment | undefined {
  const env = currentClerkEnvironment();
  if (env === 'PRODUCTION') return 'PRODUCTION';
  if (env === 'DEVELOPMENT' || env === 'LOCAL') return 'DEVELOPMENT';
  return undefined;
}

/**
 * Of the given Clerk user ids, the ones that exist in this deployment's Clerk instance.
 * Returns null when Clerk cannot be asked, so callers can fall back to the stored values.
 */
export async function clerkUserIdsInCurrentInstance(userIds: string[]): Promise<Set<string> | null> {
  const ids = Array.from(new Set(userIds.filter((id) => typeof id === 'string' && id.startsWith('user_'))));
  if (ids.length === 0) return new Set();
  try {
    const client = await clerkClient();
    const found = new Set<string>();
    for (let i = 0; i < ids.length; i += 100) {
      const chunk = ids.slice(i, i + 100);
      const res = await client.users.getUserList({ userId: chunk, limit: chunk.length });
      for (const user of res.data) found.add(user.id);
    }
    return found;
  } catch (error) {
    console.warn('[clerkUserIdsInCurrentInstance] Clerk lookup failed', error);
    return null;
  }
}

type ProfileRow = { userId?: string | null; clerkEnvironment?: string | null };

/**
 * The same person can have one user_profile per Clerk instance in a tenant (dev and prod Clerk ids,
 * e.g. after production profiles are pulled into a local DB). The stored clerk_environment on such
 * rows is not reliable, so ask Clerk which rows belong to this deployment's instance and label the
 * rest as the other instance. Rows are returned unchanged when Clerk cannot be asked.
 */
export async function annotateClerkInstance<T extends ProfileRow>(
  rows: T[],
): Promise<(T & { clerkInCurrentInstance?: boolean; displayClerkEnvironment?: string })[]> {
  const instance = currentClerkInstance();
  if (!instance || rows.length === 0) return rows;
  const found = await clerkUserIdsInCurrentInstance(rows.map((row) => row.userId || ''));
  if (!found) return rows;
  const other: ClerkInstanceEnvironment = instance === 'PRODUCTION' ? 'DEVELOPMENT' : 'PRODUCTION';
  return rows.map((row) => {
    if (!row.userId) return row;
    const inCurrent = found.has(row.userId);
    const env = inCurrent ? instance : other;
    // Keep the finer LOCAL label for test-instance rows that recorded it.
    const displayClerkEnvironment = env === 'DEVELOPMENT' && row.clerkEnvironment === 'LOCAL' ? 'LOCAL' : env;
    return { ...row, clerkInCurrentInstance: inCurrent, displayClerkEnvironment };
  });
}
