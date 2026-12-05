export interface SfTeamMember {
  id: number | null;
  firstName: string;
  lastName: string;
  title?: string | null;
  designation?: string | null;
  bio?: string | null;
  email?: string | null;
  profileImageUrl?: string | null;
  expertise?: string | null;
  department?: string | null;
  linkedinUrl?: string | null;
  twitterUrl?: string | null;
  websiteUrl?: string | null;
  priorityOrder?: number | null;
}
