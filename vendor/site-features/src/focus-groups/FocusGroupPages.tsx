import { unstable_noStore } from 'next/cache';
import type { Metadata } from 'next';
import StatusPanel from '../manual-checkout/StatusPanel';
import type { SfBackend } from '../core/backend';
import { loadFocusGroupBySlug, loadFocusGroupDetail, loadFocusGroups } from './data';
import { parseFocusGroupDescription } from './extras';
import FocusGroupsDirectory from './FocusGroupsDirectory';
import FocusGroupDetailView from './FocusGroupDetailView';
import type { SfActionResult, SfFocusGroupInterestInput, SfInterestResult } from './types';

export interface FocusGroupsAdapter {
  backend: SfBackend;
  /** Server side: the signed-in Clerk user id, or null. */
  getUserId: () => Promise<string | null>;
  /** The site's 'use server' actions (they call joinFocusGroup / leaveFocusGroup / submitFocusGroupInterest). */
  join: (focusGroupId: number) => Promise<SfActionResult>;
  leave: (focusGroupId: number) => Promise<SfActionResult>;
  submitInterest: (input: SfFocusGroupInterestInput) => Promise<SfInterestResult>;
}

export interface FocusGroupsOptions {
  basePath?: string;
  eventsBasePath?: string;
  signInPath?: string;
  signUpPath?: string;
  pageSize?: number;
}

type SlugParams = Promise<{ slug: string }> | { slug: string };

/** Body of /focus-groups. The site keeps its own hero and background around it. */
export async function FocusGroupsList({ backend, options }: { backend: SfBackend; options?: FocusGroupsOptions }) {
  unstable_noStore();
  const { groups } = await loadFocusGroups(backend);
  return (
    <FocusGroupsDirectory groups={groups} basePath={options?.basePath} eventsBasePath={options?.eventsBasePath} pageSize={options?.pageSize} />
  );
}

/** /focus-groups/[slug], shared by every satellite. */
export async function FocusGroupDetailPage({ params, adapter, options }: { params: SlugParams; adapter: FocusGroupsAdapter; options?: FocusGroupsOptions }) {
  unstable_noStore();
  const { slug } = await params;
  const base = options?.basePath ?? '/focus-groups';
  const userId = await adapter.getUserId().catch(() => null);
  const detail = await loadFocusGroupDetail(adapter.backend, decodeURIComponent(slug), userId);
  if (!detail) {
    return (
      <StatusPanel
        tone="neutral"
        title="Focus Group Not Found"
        message="We couldn't find this focus group. It may have been renamed or removed."
        actions={[{ href: base, label: 'All Focus Groups', variant: 'primary' }]}
      />
    );
  }
  return (
    <FocusGroupDetailView
      detail={detail}
      slug={slug}
      join={adapter.join}
      leave={adapter.leave}
      submitInterest={adapter.submitInterest}
      basePath={base}
      eventsBasePath={options?.eventsBasePath}
      signInPath={options?.signInPath}
      signUpPath={options?.signUpPath}
    />
  );
}

/** generateMetadata for /focus-groups/[slug]. */
export async function focusGroupMetadata(backend: SfBackend, params: SlugParams): Promise<Metadata> {
  const { slug } = await params;
  const group = await loadFocusGroupBySlug(backend, decodeURIComponent(slug)).catch(() => null);
  if (!group) return { title: 'Focus Group' };
  const title = group.name || 'Focus Group';
  const description =
    parseFocusGroupDescription(group.description).description.slice(0, 160) ||
    `Join ${title}: community focus group events, meetings, and updates.`;
  const cover = group.coverImageUrl?.trim() || undefined;
  return {
    title,
    description,
    openGraph: { title, description, type: 'website', ...(cover ? { images: [{ url: cover }] } : {}) },
    twitter: { card: cover ? 'summary_large_image' : 'summary', title, description, ...(cover ? { images: [cover] } : {}) },
  };
}
