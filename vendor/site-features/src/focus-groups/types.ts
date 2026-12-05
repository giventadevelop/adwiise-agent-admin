export interface SfFocusGroup {
  id: number;
  name?: string | null;
  slug?: string | null;
  description?: string | null;
  searchText?: string | null;
  coverImageUrl?: string | null;
  isActive?: boolean | null;
}

export interface SfFocusGroupEvent {
  id?: number | null;
  title?: string | null;
  caption?: string | null;
  description?: string | null;
  startDate?: string | null;
  startTime?: string | null;
}

export interface SfFocusGroupCard extends SfFocusGroup {
  /** Up to three upcoming events linked through event_focus_groups. */
  events: SfFocusGroupEvent[];
}

export interface SfFocusGroupMembership {
  id: number;
  status?: string | null;
  role?: string | null;
}

export interface SfFocusGroupPerson {
  key: string;
  displayName: string;
  role?: string | null;
  email?: string | null;
  imageUrl?: string | null;
}

export interface SfGalleryItem {
  key: string;
  fileUrl: string;
  title?: string | null;
  description?: string | null;
  altText?: string | null;
}

export interface SfFocusGroupExtras {
  announcements?: string;
  meetingSchedule?: string;
  /** When true, member names and photos are visible to everyone; default members only. */
  showMemberGalleryPublic?: boolean;
}

export interface SfFocusGroupDetail {
  group: SfFocusGroup;
  description: string;
  extras: SfFocusGroupExtras;
  coverUrl: string | null;
  memberCount: number;
  events: SfFocusGroupEvent[];
  gallery: SfGalleryItem[];
  organisers: SfFocusGroupPerson[];
  /** Empty unless the gallery is public or the viewer is an active member. */
  members: SfFocusGroupPerson[];
  showMemberGallery: boolean;
  viewer: { signedIn: boolean; membership: SfFocusGroupMembership | null; isActiveMember: boolean; isPending: boolean };
}

export type SfActionResult = { ok: true } | { ok: false; error: string };
export type SfInterestResult = { ok: true; alreadyMember?: boolean } | { ok: false; error: string };

export interface SfFocusGroupInterestInput {
  focusGroupId: number;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  message?: string;
}
