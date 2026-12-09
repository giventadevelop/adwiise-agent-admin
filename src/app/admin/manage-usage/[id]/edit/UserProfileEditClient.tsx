'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { flushSync } from 'react-dom';
import type { UserProfileDTO } from '@/types';
import { rolesOfProfile } from '@/lib/utils';
import { patchUserProfileServer, fetchTenantIdOptionsServer } from '../../ApiServerActions';
import SuccessDialog from '@/components/SuccessDialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const CLERK_ENVIRONMENTS = ['PRODUCTION', 'DEVELOPMENT', 'LOCAL'] as const;

const STATUS_OPTIONS = [
  'ACTIVE',
  'INACTIVE',
  'PENDING_APPROVAL',
  'SUSPENDED',
  'BANNED',
  'REJECTED',
  'APPROVED',
] as const;

const SECTION_CLASS =
  'rounded-xl border border-gray-200 bg-slate-50/80 p-4 sm:p-5 space-y-4';
const SECTION_TITLE_CLASS =
  'text-base font-semibold text-gray-900 border-b border-gray-200 pb-2';

function humanizeEnumLabel(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function isSuperAdminRole(role?: string | null) {
  return String(role || '').trim().toUpperCase() === 'SUPER_ADMIN';
}

function rolesAssignableByCaller(
  options: { code: string; label: string }[],
  isPlatformSuperAdmin: boolean,
) {
  if (isPlatformSuperAdmin) return options;
  return options.filter((option) => !isSuperAdminRole(option.code));
}

function withCurrentRole(options: { code: string; label: string }[], current?: string | null) {
  if (current && !options.some((option) => option.code === current)) {
    return [...options, { code: current, label: current }];
  }
  return options;
}

type Props = {
  profile: UserProfileDTO;
  roleOptions: { code: string; label: string }[];
  isPlatformSuperAdmin: boolean;
  tenantIdOptions: string[];
};

export default function UserProfileEditClient({
  profile,
  roleOptions,
  isPlatformSuperAdmin,
  tenantIdOptions: initialTenantOptions,
}: Props) {
  const router = useRouter();
  const [form, setForm] = useState<Partial<UserProfileDTO>>(() => ({
    ...profile,
    userRoles: rolesOfProfile(profile),
  }));
  const [tenantIdOptions, setTenantIdOptions] = useState(initialTenantOptions);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showErrors, setShowErrors] = useState(false);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const fieldRefs = useRef<Record<string, HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>>({});

  useEffect(() => {
    setForm({ ...profile, userRoles: rolesOfProfile(profile) });
  }, [profile]);

  useEffect(() => {
    if (!isPlatformSuperAdmin) return;
    fetchTenantIdOptionsServer()
      .then((ids) => {
        if (ids.length > 0) setTenantIdOptions(ids);
      })
      .catch(() => {});
  }, [isPlatformSuperAdmin]);

  const currentRoles = rolesOfProfile(profile);
  const roleLocked = !isPlatformSuperAdmin && currentRoles.some(isSuperAdminRole);
  // SUPER_ADMIN checkbox is platform-super-admin only — never surface it to org ADMIN (even via withCurrentRole).
  const selectableRoles = currentRoles
    .reduce(
      (options, role) => withCurrentRole(options, role),
      rolesAssignableByCaller(roleOptions, isPlatformSuperAdmin),
    )
    .filter((option) => isPlatformSuperAdmin || !isSuperAdminRole(option.code));
  const selectedRoles = form.userRoles ?? [];

  const toggleRole = (code: string) => {
    if (roleLocked) return;
    if (!isPlatformSuperAdmin && isSuperAdminRole(code)) return;
    setForm((f) => {
      const current = f.userRoles ?? [];
      const picked = current.includes(code) ? current.filter((r) => r !== code) : [...current, code];
      const ordered = selectableRoles.map((o) => o.code).filter((c) => picked.includes(c));
      return { ...f, userRoles: ordered, userRole: ordered[0] };
    });
    if (errors.userRoles) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.userRoles;
        return next;
      });
    }
  };

  const scrollToFirstError = (errorObj: Record<string, string>) => {
    const first = Object.keys(errorObj)[0];
    if (first && fieldRefs.current[first]) {
      fieldRefs.current[first].scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => fieldRefs.current[first]?.focus(), 100);
    }
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.firstName?.trim()) errs.firstName = 'First name is required';
    if (!form.lastName?.trim()) errs.lastName = 'Last name is required';
    if (!form.email?.trim()) errs.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errs.email = 'Enter a valid email address';
    }
    if (!form.userRoles || form.userRoles.length === 0) {
      errs.userRoles = 'Pick at least one role';
    }
    if (form.clerkEnvironment && !CLERK_ENVIRONMENTS.includes(form.clerkEnvironment as (typeof CLERK_ENVIRONMENTS)[number])) {
      errs.clerkEnvironment = 'Environment must be PRODUCTION, DEVELOPMENT, or LOCAL';
    }
    const hasErrors = Object.keys(errs).length > 0;
    if (hasErrors) {
      flushSync(() => {
        setErrors(errs);
        setShowErrors(true);
      });
      scrollToFirstError(errs);
    } else {
      setErrors({});
      setShowErrors(false);
    }
    return !hasErrors;
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
    setForm((f) => ({ ...f, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!profile.id) return;
    if (!validate()) return;

    const nextRoles = rolesOfProfile({
      userRole: form.userRole ?? profile.userRole,
      userRoles: form.userRoles,
    });
    if (!isPlatformSuperAdmin) {
      if (nextRoles.some(isSuperAdminRole) && !currentRoles.some(isSuperAdminRole)) {
        setErrorMessage('Only a Super Admin can promote a user to SUPER_ADMIN.');
        return;
      }
      if (currentRoles.some(isSuperAdminRole)) {
        setErrorMessage('Only a Super Admin can change a SUPER_ADMIN user.');
        return;
      }
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      const payload: Partial<UserProfileDTO> = {
        ...form,
        id: profile.id,
        updatedAt: new Date().toISOString(),
        // Empty select clears to NULL (CHECK: NULL | PRODUCTION | DEVELOPMENT | LOCAL)
        clerkEnvironment: form.clerkEnvironment?.trim() || undefined,
      };
      if (!payload.clerkEnvironment) {
        // merge-patch: explicit null clears the column when admin chooses UNKNOWN
        (payload as Record<string, unknown>).clerkEnvironment = null;
      }
      if (!isPlatformSuperAdmin) {
        // Org admins cannot move tenants or change Clerk user id via this form.
        payload.tenantId = profile.tenantId;
        payload.userId = profile.userId;
        delete (payload as Record<string, unknown>).clerkUserId;
        // Never let a non–super-admin submit SUPER_ADMIN in roles.
        const safeRoles = (payload.userRoles ?? []).filter((r) => !isSuperAdminRole(r));
        payload.userRoles = safeRoles;
        payload.userRole = safeRoles[0] ?? payload.userRole;
      }
      const res = await patchUserProfileServer(profile.id, payload, profile.tenantId);
      if (res && !('error' in res && res.error)) {
        setShowSuccessDialog(true);
        return;
      }
      setErrorMessage(
        res && typeof res === 'object' && 'error' in res
          ? String((res as { error?: string }).error || 'Failed to update user')
          : 'Failed to update user',
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update user');
    } finally {
      setLoading(false);
    }
  };

  const handleSuccessClose = () => {
    setShowSuccessDialog(false);
    router.push('/admin/manage-usage');
    router.refresh();
  };

  const handleCancelConfirm = () => {
    setShowCancelDialog(false);
    router.push('/admin/manage-usage');
  };

  const inputClass = (field: string) =>
    `mt-1 block w-full border rounded-xl px-4 py-3 text-base bg-white focus-visible:outline-none focus-visible:ring-2 ${
      errors[field]
        ? 'border-red-500 focus:border-red-500 focus:ring-red-500 focus-visible:ring-red-400'
        : 'border-gray-400 focus:border-blue-500 focus:ring-blue-500 focus-visible:ring-blue-400'
    }`;

  const formatWhen = (value?: string | null) => {
    if (!value) return '—';
    try {
      return new Date(value).toLocaleString();
    } catch {
      return value;
    }
  };

  return (
    <>
    <form
      onSubmit={handleSubmit}
      className="space-y-6 bg-white rounded-2xl shadow-lg border border-gray-200 p-6 sm:p-8"
    >
      {/* Account identity — Clerk user ID editable only for platform Super Admin */}
      <section className={SECTION_CLASS}>
        <h2 className={SECTION_TITLE_CLASS}>
          Account{isPlatformSuperAdmin ? '' : ' (read-only)'}
        </h2>

        {isPlatformSuperAdmin ? (
          <div>
            <label htmlFor="userId" className="block text-sm font-medium text-gray-700">
              Clerk user ID
            </label>
            <input
              ref={(el) => {
                if (el) fieldRefs.current.userId = el;
              }}
              id="userId"
              name="userId"
              type="text"
              autoComplete="off"
              className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 px-4 py-3 text-base font-mono bg-white"
              value={form.userId || ''}
              onChange={handleChange}
            />
            <p className="mt-1 text-xs text-gray-500 leading-snug">
              Only Super Admin can change this (e.g. after Clerk re-provisioning). Keep it matching Clerk Dashboard.
            </p>
          </div>
        ) : null}

        <div className="bg-white/70 rounded-lg border border-gray-100 p-3 sm:p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <span className="block text-gray-500">Profile ID</span>
              <span className="font-mono text-gray-900">{profile.id}</span>
            </div>
            {!isPlatformSuperAdmin ? (
              <div>
                <span className="block text-gray-500">Clerk user ID</span>
                <span className="font-mono text-gray-900 break-all">{profile.userId || '—'}</span>
              </div>
            ) : null}
            <div>
              <span className="block text-gray-500">Created</span>
              <span className="text-gray-900">{formatWhen(profile.createdAt)}</span>
            </div>
            <div>
              <span className="block text-gray-500">Updated</span>
              <span className="text-gray-900">{formatWhen(profile.updatedAt)}</span>
            </div>
            <div>
              <span className="block text-gray-500">Reviewed by admin at</span>
              <span className="text-gray-900">{formatWhen(profile.reviewedByAdminAt)}</span>
            </div>
            <div>
              <span className="block text-gray-500">Reviewed by admin ID</span>
              <span className="font-mono text-gray-900">{profile.reviewedByAdminId ?? '—'}</span>
            </div>
            <div>
              <span className="block text-gray-500">Email subscribed</span>
              <span className="text-gray-900">{profile.isEmailSubscribed ? 'Yes' : 'No'}</span>
            </div>
            <div>
              <span className="block text-gray-500">Subscription token used</span>
              <span className="text-gray-900">{profile.isEmailSubscriptionTokenUsed ? 'Yes' : 'No'}</span>
            </div>
            <div className="sm:col-span-2">
              <span className="block text-gray-500">Email subscription token</span>
              <span className="font-mono text-xs text-gray-700 break-all">
                {profile.emailSubscriptionToken || '—'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Tenant */}
      <section className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 space-y-2">
        <label htmlFor="tenantId" className="block text-sm font-medium text-gray-700">
          Tenant ID
        </label>
        {isPlatformSuperAdmin ? (
          <>
            <input
              ref={(el) => {
                if (el) fieldRefs.current.tenantId = el;
              }}
              id="tenantId"
              name="tenantId"
              type="text"
              list="edit-user-tenant-id-options"
              autoComplete="off"
              className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base font-mono bg-white"
              value={form.tenantId || ''}
              onChange={handleChange}
            />
            <datalist id="edit-user-tenant-id-options">
              {tenantIdOptions.map((id) => (
                <option key={id} value={id} />
              ))}
            </datalist>
            <p className="text-xs text-gray-600 leading-snug">
              Changing this moves the profile and its role mappings to that tenant. The tenant must exist, and the user
              must not already have a profile there.
              {profile.tenantId && form.tenantId && form.tenantId !== profile.tenantId ? (
                <>
                  {' '}
                  Currently <span className="font-mono font-semibold">{profile.tenantId}</span>.
                </>
              ) : null}
            </p>
          </>
        ) : (
          <p className="font-mono text-base text-gray-900">{profile.tenantId || 'N/A'}</p>
        )}
      </section>

      {/* Contact */}
      <section className={SECTION_CLASS}>
        <h2 className={SECTION_TITLE_CLASS}>Contact</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="firstName" className="block text-sm font-medium text-gray-700">
              First Name *
            </label>
            <input
              ref={(el) => {
                if (el) fieldRefs.current.firstName = el;
              }}
              id="firstName"
              name="firstName"
              type="text"
              className={inputClass('firstName')}
              value={form.firstName || ''}
              onChange={handleChange}
            />
            {errors.firstName ? <p className="text-red-500 text-sm mt-1">{errors.firstName}</p> : null}
          </div>
          <div>
            <label htmlFor="lastName" className="block text-sm font-medium text-gray-700">
              Last Name *
            </label>
            <input
              ref={(el) => {
                if (el) fieldRefs.current.lastName = el;
              }}
              id="lastName"
              name="lastName"
              type="text"
              className={inputClass('lastName')}
              value={form.lastName || ''}
              onChange={handleChange}
            />
            {errors.lastName ? <p className="text-red-500 text-sm mt-1">{errors.lastName}</p> : null}
          </div>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700">
              Email *
            </label>
            <input
              ref={(el) => {
                if (el) fieldRefs.current.email = el;
              }}
              id="email"
              name="email"
              type="email"
              className={inputClass('email')}
              value={form.email || ''}
              onChange={handleChange}
            />
            {errors.email ? <p className="text-red-500 text-sm mt-1">{errors.email}</p> : null}
          </div>
          <div>
            <label htmlFor="phone" className="block text-sm font-medium text-gray-700">
              Phone <span className="font-normal text-gray-500">(555-123-4567)</span>
            </label>
            <input
              id="phone"
              name="phone"
              type="text"
              className={inputClass('phone')}
              value={form.phone || ''}
              onChange={handleChange}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="profileImageUrl" className="block text-sm font-medium text-gray-700">
              Profile Image URL <span className="font-normal text-gray-500">(https://…)</span>
            </label>
            <input
              id="profileImageUrl"
              name="profileImageUrl"
              type="text"
              className={inputClass('profileImageUrl')}
              value={form.profileImageUrl || ''}
              onChange={handleChange}
            />
          </div>
        </div>
      </section>

      {/* Address */}
      <section className={SECTION_CLASS}>
        <h2 className={SECTION_TITLE_CLASS}>Address</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {(
            [
              ['addressLine1', 'Address Line 1', ''],
              ['addressLine2', 'Address Line 2', ''],
              ['city', 'City', ''],
              ['state', 'State', ''],
              ['zipCode', 'Zip Code', '(07001)'],
              ['country', 'Country', ''],
            ] as const
          ).map(([name, label, sample]) => (
            <div key={name}>
              <label htmlFor={name} className="block text-sm font-medium text-gray-700">
                {label}
                {sample ? <span className="font-normal text-gray-500"> {sample}</span> : null}
              </label>
              <input
                id={name}
                name={name}
                type="text"
                className={inputClass(name)}
                value={(form[name] as string) || ''}
                onChange={handleChange}
              />
            </div>
          ))}
        </div>
      </section>

      {/* India */}
      <section className={SECTION_CLASS}>
        <h2 className={SECTION_TITLE_CLASS}>India related details</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {(
            [
              ['familyName', 'Family Name', '(Varughese)'],
              ['cityTown', 'City/Town', '(Kottayam)'],
              ['district', 'District', '(Ernakulam)'],
              ['educationalInstitution', 'Educational Institution', '(MG University)'],
            ] as const
          ).map(([name, label, sample]) => (
            <div key={name}>
              <label htmlFor={name} className="block text-sm font-medium text-gray-700">
                {label} <span className="font-normal text-gray-500">{sample}</span>
              </label>
              <input
                id={name}
                name={name}
                type="text"
                className={inputClass(name)}
                value={(form[name] as string) || ''}
                onChange={handleChange}
              />
            </div>
          ))}
        </div>
      </section>

      {/* Notes */}
      <section className={SECTION_CLASS}>
        <h2 className={SECTION_TITLE_CLASS}>Notes</h2>
        <div>
          <label htmlFor="notes" className="block text-sm font-medium text-gray-700">
            Notes <span className="font-normal text-gray-500">(internal admin notes)</span>
          </label>
          <textarea
            id="notes"
            name="notes"
            rows={4}
            className={inputClass('notes')}
            value={form.notes || ''}
            onChange={handleChange}
          />
        </div>
      </section>

      {/* Roles + status + environment */}
      <section className={SECTION_CLASS}>
        <h2 className={SECTION_TITLE_CLASS}>Access & status</h2>
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900 leading-snug">
          <p className="font-semibold mb-1">One profile, many roles (mapping table)</p>
          <p>
            This page edits a single <span className="font-mono">user_profile</span> row. Checking multiple roles updates{' '}
            <span className="font-mono">user_profile_access_role</span> for this profile — it does{' '}
            <strong>not</strong> create extra user rows. The first role in catalog order is the primary{' '}
            <span className="font-mono">user_role</span>. On login, admin access is granted if{' '}
            <strong>any</strong> held role is ADMIN, SUPER_ADMIN, or a catalog role with &quot;grants admin&quot;.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <span className="block text-sm font-medium text-gray-700 mb-1">Roles *</span>
            <div
              role="group"
              aria-label="Roles"
              className={`mt-1 max-h-64 overflow-y-auto rounded-xl border px-3 py-2 space-y-0.5 ${
                errors.userRoles ? 'border-red-500' : 'border-gray-400'
              } ${roleLocked ? 'bg-gray-100' : 'bg-white'}`}
            >
              {selectableRoles.map((option) => (
                <label
                  key={option.code}
                  className={`flex items-center gap-3 py-2 px-1 text-sm text-gray-800 rounded-lg transition-colors duration-150 ${
                    roleLocked ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-gray-400 cursor-pointer focus-visible:ring-2 focus-visible:ring-blue-400"
                    checked={selectedRoles.includes(option.code)}
                    disabled={roleLocked}
                    onChange={() => toggleRole(option.code)}
                  />
                  <span>{option.label}</span>
                  {form.userRole === option.code && selectedRoles.length > 0 ? (
                    <span className="ml-auto rounded-md bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">
                      primary
                    </span>
                  ) : null}
                </label>
              ))}
            </div>
            {errors.userRoles ? <p className="text-red-500 text-sm mt-1">{errors.userRoles}</p> : null}
            <p className="mt-1.5 text-xs text-gray-500 leading-snug">
              {roleLocked ? (
                <>Only a Super Admin can change a SUPER_ADMIN user.</>
              ) : !isPlatformSuperAdmin ? (
                <>
                  The <strong>Super Admin</strong> role is hidden — only a logged-in Super Admin can assign it.
                </>
              ) : (
                <>
                  For gas station tenants, use <strong>GAS_STATION_ADMIN</strong> (all locations) or{' '}
                  <strong>GAS_STATION_MANAGER</strong> (assigned locations).
                </>
              )}
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="userStatus" className="block text-sm font-medium text-gray-700">
                Status
              </label>
              <select
                id="userStatus"
                name="userStatus"
                className={inputClass('userStatus')}
                value={form.userStatus || ''}
                onChange={handleChange}
              >
                <option value="">Select Status</option>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {humanizeEnumLabel(s)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="clerkEnvironment" className="block text-sm font-medium text-gray-700">
                Clerk environment
              </label>
              <select
                ref={(el) => {
                  if (el) fieldRefs.current.clerkEnvironment = el;
                }}
                id="clerkEnvironment"
                name="clerkEnvironment"
                className={inputClass('clerkEnvironment')}
                value={form.clerkEnvironment || ''}
                onChange={handleChange}
              >
                <option value="">Unknown (not set)</option>
                {CLERK_ENVIRONMENTS.map((env) => (
                  <option key={env} value={env}>
                    {humanizeEnumLabel(env)}
                  </option>
                ))}
              </select>
              {errors.clerkEnvironment ? (
                <p className="text-red-500 text-sm mt-1">{errors.clerkEnvironment}</p>
              ) : null}
              <p className="mt-1.5 text-xs text-gray-500 leading-snug">
                Which Clerk world this user signed up in. Set to <strong>Production</strong> for live signups that were
                saved as null. Allowed values match the database check constraint.
              </p>
            </div>
          </div>
        </div>
      </section>

      {showErrors && Object.keys(errors).length > 0 ? (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-sm font-medium text-red-800">
            Please fix the following {Object.keys(errors).length} error
            {Object.keys(errors).length !== 1 ? 's' : ''}:
          </h3>
          <ul className="mt-2 text-sm text-red-700 list-disc pl-5 space-y-1">
            {Object.entries(errors).map(([field, message]) => (
              <li key={field}>
                <span className="font-medium capitalize">{field.replace(/([A-Z])/g, ' $1').trim()}:</span> {message}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {errorMessage ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {errorMessage}
        </p>
      ) : null}

      {/* Sticky action bar */}
      <div className="sticky bottom-0 z-10 -mx-6 sm:-mx-8 px-6 sm:px-8 py-4 mt-2 border-t border-gray-200 bg-white/95 backdrop-blur-sm rounded-b-2xl">
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="submit"
            disabled={loading}
            className="flex-1 cursor-pointer flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-400 focus-visible:ring-offset-2"
            title={loading ? 'Saving...' : 'Save Changes'}
            aria-label={loading ? 'Saving...' : 'Save Changes'}
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
              {loading ? (
                <svg className="animate-spin w-6 h-6 text-green-600" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
              ) : (
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              )}
            </div>
            <span className="font-semibold text-green-700">{loading ? 'Saving...' : 'Save Changes'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCancelDialog(true)}
            disabled={loading}
            className="flex-1 cursor-pointer flex-shrink-0 h-14 rounded-xl bg-red-100 hover:bg-red-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2"
            title="Cancel"
            aria-label="Cancel"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-red-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <span className="font-semibold text-red-700">Cancel</span>
          </button>
        </div>
      </div>
    </form>

    <SuccessDialog
      isOpen={showSuccessDialog}
      onClose={handleSuccessClose}
      title="User updated"
      message="The user profile was saved successfully."
      buttonText="Back to Manage Usage"
    />

    <AlertDialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Discard changes?</AlertDialogTitle>
          <AlertDialogDescription>
            Any unsaved edits to this user profile will be lost. Are you sure you want to leave?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex flex-row gap-3 sm:gap-4">
          <AlertDialogCancel
            className="flex-1 flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <span className="font-semibold text-blue-700">Keep Editing</span>
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleCancelConfirm}
            className="flex-1 flex-shrink-0 h-14 rounded-xl bg-red-100 hover:bg-red-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-red-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </div>
            <span className="font-semibold text-red-700">Leave Without Saving</span>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
