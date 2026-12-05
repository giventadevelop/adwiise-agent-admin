import type { SfEventDetails } from '../types';

/** Event fields the registration pages read. */
export interface SfRegistrationEvent extends SfEventDetails {
  isRegistrationRequired?: boolean | null;
  externalTicketUrl?: string | null;
}

/** What a logged-in visitor's profile pre-fills. */
export interface SfRegistrationPrefill {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  /** user_profile id, saved as the attendee's attendeeId. */
  attendeeId?: number | null;
}

export interface SfRegistrationGuestInput {
  firstName: string;
  lastName: string;
  ageGroup: string;
  email?: string;
  phone?: string;
}

/** Sent to the site's register action. The site adds the tenant from its own env. */
export interface SfRegistrationInput {
  eventId: number;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  notes?: string;
  attendeeId?: number | null;
  registrationStatus: string;
  guests: SfRegistrationGuestInput[];
}

export type SfRegisterResult = { ok: true; attendeeId: number } | { ok: false; error: string };

export interface SfRegisteredAttendee {
  id?: number;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
  registrationStatus?: string | null;
  registrationDate?: string | null;
}

export interface SfRegisteredGuest {
  id?: number;
  firstName?: string | null;
  lastName?: string | null;
  ageGroup?: string | null;
  email?: string | null;
  phone?: string | null;
}

export interface SfRegisteredAttachment {
  id?: number;
  title?: string | null;
  fileName?: string | null;
  originalFileName?: string | null;
}

export interface SfRegistrationRecord {
  attendee: SfRegisteredAttendee;
  guests: SfRegisteredGuest[];
  attachments: SfRegisteredAttachment[];
}
