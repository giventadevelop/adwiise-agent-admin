import { getList, SIMPLE_EMAIL, type SfBackend } from '../core/backend';
import { loadProfileByUserId } from './data';
import type { SfActionResult, SfFocusGroupInterestInput, SfInterestResult } from './types';

/**
 * Server-side logic behind the site's focus-group 'use server' actions. The site resolves the
 * signed-in user (Clerk) and passes the userId; the tenant comes from the site's backend.
 */

const errorText = (text: string | undefined, fallback: string) => (text && text.length < 300 ? text : fallback);

export async function joinFocusGroup(backend: SfBackend, userId: string | null, focusGroupId: number): Promise<SfActionResult> {
  if (!userId) return { ok: false, error: 'Please sign in to join.' };
  const profile = await loadProfileByUserId(backend, userId);
  if (!profile?.id) return { ok: false, error: 'Your profile was not found. Please complete your profile first.' };
  const existing = await getList<{ id?: number }>(backend, '/api/focus-group-members', {
    'focusGroupId.equals': focusGroupId,
    'userProfileId.equals': profile.id,
    size: 1,
  });
  if (existing.items.length > 0) return { ok: true };
  const now = new Date().toISOString();
  const res = await backend.request('/api/focus-group-members', {
    method: 'POST',
    body: { focusGroupId, userProfileId: profile.id, tenantId: backend.tenantId(), role: 'MEMBER', status: 'ACTIVE', createdAt: now, updatedAt: now },
  });
  return res.ok ? { ok: true } : { ok: false, error: errorText(res.text, 'Could not join the group. Please try again.') };
}

/** Removes the signed-in user's own membership (looked up server side, never trusted from the browser). */
export async function leaveFocusGroup(backend: SfBackend, userId: string | null, focusGroupId: number): Promise<SfActionResult> {
  if (!userId) return { ok: false, error: 'Please sign in.' };
  const profile = await loadProfileByUserId(backend, userId);
  if (!profile?.id) return { ok: false, error: 'Your profile was not found.' };
  const { items } = await getList<{ id?: number }>(backend, '/api/focus-group-members', {
    'focusGroupId.equals': focusGroupId,
    'userProfileId.equals': profile.id,
    size: 5,
  });
  for (const m of items) {
    if (!m.id) continue;
    const res = await backend.request(`/api/focus-group-members/${m.id}`, { method: 'DELETE' });
    if (!res.ok) return { ok: false, error: errorText(res.text, 'Could not leave the group. Please try again.') };
  }
  return { ok: true };
}

/** Guest interest: find or create a user_profile by email, then add a PENDING membership. */
export async function submitFocusGroupInterest(backend: SfBackend, input: SfFocusGroupInterestInput): Promise<SfInterestResult> {
  const focusGroupId = Number(input.focusGroupId);
  const firstName = (input.firstName || '').trim();
  const lastName = (input.lastName || '').trim();
  const email = (input.email || '').trim().toLowerCase();
  const phone = (input.phone || '').trim();
  const message = (input.message || '').trim().slice(0, 1000);
  if (!focusGroupId) return { ok: false, error: 'Invalid focus group.' };
  if (!firstName || !lastName) return { ok: false, error: 'First and last name are required.' };
  if (!SIMPLE_EMAIL.test(email)) return { ok: false, error: 'Please enter a valid email address.' };

  try {
    const tenantId = backend.tenantId();
    const found = await getList<{ id?: number; notes?: string | null }>(backend, '/api/user-profiles', { 'email.equals': email, size: 1 });
    let profileId = Number(found.items[0]?.id) || 0;
    const now = new Date().toISOString();

    if (!profileId) {
      const notes = [`Focus group guest interest (group ${focusGroupId})`, message ? `Message: ${message}` : null].filter(Boolean).join(' — ');
      const created = await backend.request<{ id?: number }>('/api/user-profiles', {
        method: 'POST',
        body: {
          userId: `guest_fg_${email.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 80)}_${Date.now()}`,
          email,
          firstName,
          lastName,
          phone,
          notes,
          tenantId,
          userRole: 'MEMBER',
          userStatus: 'PENDING_APPROVAL',
          status: 'PENDING_COMPLETION',
          createdAt: now,
          updatedAt: now,
        },
      });
      profileId = Number(created.data?.id) || 0;
      if (!created.ok || !profileId) return { ok: false, error: 'Could not save your details. Please try again.' };
    } else if (message) {
      const prev = String(found.items[0]?.notes || '');
      const line = `[FG ${focusGroupId} interest] ${message}`;
      if (!prev.includes(line)) {
        await backend
          .request(`/api/user-profiles/${profileId}`, {
            method: 'PATCH',
            contentType: 'application/merge-patch+json',
            body: { id: profileId, notes: prev ? `${prev}\n${line}` : line, updatedAt: now },
          })
          .catch(() => null);
      }
    }

    const existing = await getList<{ id?: number }>(backend, '/api/focus-group-members', {
      'focusGroupId.equals': focusGroupId,
      'userProfileId.equals': profileId,
      size: 1,
    });
    if (existing.items.length > 0) return { ok: true, alreadyMember: true };

    const joined = await backend.request('/api/focus-group-members', {
      method: 'POST',
      body: { focusGroupId, userProfileId: profileId, tenantId, role: 'MEMBER', status: 'PENDING', createdAt: now, updatedAt: now },
    });
    if (!joined.ok) {
      if (joined.status === 409 || String(joined.text).toLowerCase().includes('duplicate')) return { ok: true, alreadyMember: true };
      return { ok: false, error: 'Could not submit your interest. Please try again.' };
    }
    return { ok: true };
  } catch (error) {
    console.error('[sf/focus-groups] interest failed', error);
    return { ok: false, error: 'Could not submit your interest. Please try again.' };
  }
}
