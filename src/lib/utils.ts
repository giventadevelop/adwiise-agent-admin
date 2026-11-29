import { customAlphabet } from "nanoid";
import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import { getAppUrl } from "@/lib/env"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const nanoid = customAlphabet("abcdefghijklmnopqrstuvwxyz0123456789");

export function absoluteUrl(path: string) {
  return `${getAppUrl()}${path}`;
}

/** Built-in admin roles, plus any catalog role flagged grants_admin. */
export function isAdminRole(
  role: string | null | undefined,
  grantsAdminRoles?: ReadonlySet<string> | readonly string[] | null
): boolean {
  if (role === 'ADMIN' || role === 'SUPER_ADMIN') return true;
  if (!role || !grantsAdminRoles) return false;
  return grantsAdminRoles instanceof Set ? grantsAdminRoles.has(role) : grantsAdminRoles.includes(role);
}

type ProfileRoles = { userRole?: string | null; userRoles?: string[] | null } | null | undefined;

/** Every role a profile holds: the backend's userRoles list, or just the primary role for older responses. */
export function rolesOfProfile(profile: ProfileRoles): string[] {
  const roles = new Set<string>();
  if (profile?.userRole) roles.add(profile.userRole);
  for (const role of profile?.userRoles ?? []) if (role) roles.add(role);
  return Array.from(roles);
}

/** True when any of the profile's roles opens the admin menu. */
export function profileHasAdminRole(
  profile: ProfileRoles,
  grantsAdminRoles?: ReadonlySet<string> | readonly string[] | null
): boolean {
  return rolesOfProfile(profile).some((role) => isAdminRole(role, grantsAdminRoles));
}