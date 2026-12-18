'use client';
import { useEffect, useState, useRef, type ReactNode } from 'react';
import type { UserProfileDTO } from '@/types';
import Link from 'next/link';
import ReactDOM from 'react-dom';
// Icons removed - using inline SVGs instead
import * as XLSX from 'xlsx';
import { useAdminAccess, useAdminTenantId } from '../AdminTenantContext';
import AdminTenantFilterField from '../AdminTenantFilterField';
import SearchFieldClearButton from '@/components/admin/SearchFieldClearButton';
import {
  fetchUsersServer,
  patchUserProfileServer,
  bulkUploadUsersServer,
  deleteUserProfileServer,
} from './ApiServerActions';
import { fetchAssignableAccessRoles } from '@/app/admin/access-catalogs/ApiServerActions';
import AdminNavigation from '@/components/AdminNavigation';
import { rolesOfProfile } from '@/lib/utils';
import ManageUsageAdminGuidance from '@/components/admin/ManageUsageAdminGuidance';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import {
  AdminViewSectionCard,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';

const FALLBACK_ACCESS_ROLES = [
  { code: 'SUPER_ADMIN', label: 'Super Admin' },
  { code: 'ADMIN', label: 'Admin' },
  { code: 'GAS_STATION_ADMIN', label: 'Gas Station Admin' },
  { code: 'GAS_STATION_MANAGER', label: 'Gas Station Manager' },
  { code: 'ORGANIZER', label: 'Organizer' },
  { code: 'VOLUNTEER', label: 'Volunteer' },
  { code: 'MEMBER', label: 'Member' },
];

function isSuperAdminRole(role?: string | null) {
  return String(role || '').trim().toUpperCase() === 'SUPER_ADMIN';
}

/** Roles the current admin may assign. SUPER_ADMIN is platform-super-admin only. */
function rolesAssignableByCaller(
  options: { code: string; label: string }[],
  isPlatformSuperAdmin: boolean,
) {
  if (isPlatformSuperAdmin) return options;
  return options.filter((option) => !isSuperAdminRole(option.code));
}

const SEARCH_FIELDS = [
  { label: 'All fields', value: 'all' },
  { label: 'First Name', value: 'firstName' },
  { label: 'Last Name', value: 'lastName' },
  { label: 'Email', value: 'email' },
  { label: 'Phone', value: 'phone' },
];

function UserDetailsTooltip({ user, anchorRect, onClose }: { user: UserProfileDTO, anchorRect: DOMRect | null, onClose: () => void }) {
  if (!anchorRect) return null;

  const tooltipWidth = 450;
  const spacing = 12;

  // Always show tooltip to the right of the anchor cell, never above the columns
  let top = anchorRect.top;
  let left = anchorRect.right + spacing;

  // Clamp position to stay within the viewport
  const estimatedHeight = 300; // Heuristic average height
  if (top + estimatedHeight > window.innerHeight) {
    top = window.innerHeight - estimatedHeight - spacing;
  }
  if (top < spacing) {
    top = spacing;
  }
  if (left + tooltipWidth > window.innerWidth - spacing) {
    left = window.innerWidth - tooltipWidth - spacing;
  }

  const style: React.CSSProperties = {
    position: 'fixed',
    top: `${top}px`,
    left: `${left}px`,
    zIndex: 9999,
    background: 'white',
    border: '1px solid #cbd5e1',
    borderRadius: 8,
    boxShadow: '0 4px 24px rgba(0,0,0,0.15)',
    padding: '16px',
    width: `${tooltipWidth}px`,
    fontSize: '14px',
    maxHeight: '400px',
    overflowY: 'auto',
    transition: 'opacity 0.1s ease-in-out',
  };

  const entries = Object.entries(user);
  return ReactDOM.createPortal(
    <div
      style={style}
      tabIndex={-1}
      className="admin-tooltip"
    >
      <div className="sticky top-0 right-0 z-10 bg-white flex justify-end" style={{ minHeight: 0 }}>
        <button
          onClick={onClose}
          className="w-10 h-10 text-2xl bg-red-500 hover:bg-red-600 text-white rounded-full shadow-lg flex items-center justify-center transition-all"
          aria-label="Close tooltip"
        >
          &times;
        </button>
      </div>
      <table className="admin-tooltip-table">
        <tbody>
          {entries.map(([key, value]) => (
            <tr key={key}>
              <th>{key}</th>
              <td>{value === null || value === undefined || value === '' ? <span className="text-gray-400 italic">(empty)</span> : String(value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>,
    document.body
  );
}

type PendingUserAction = { kind: 'approve' | 'reject' | 'delete'; user: UserProfileDTO };

const CONFIRM_STYLES = {
  approve: { title: 'Approve this user?', button: 'Approve', tone: 'bg-green-100 hover:bg-green-200 text-green-800' },
  reject: { title: 'Reject this user?', button: 'Reject', tone: 'bg-red-100 hover:bg-red-200 text-red-800' },
  delete: { title: 'Delete this user permanently?', button: 'Delete permanently', tone: 'bg-red-600 hover:bg-red-700 text-white' },
} as const;

function ConfirmUserActionDialog({ action, busy, onConfirm, onCancel }: {
  action: PendingUserAction;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const style = CONFIRM_STYLES[action.kind];
  const { user } = action;
  const name = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email || `User #${user.id}`;
  return ReactDOM.createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black bg-opacity-50 p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-user-action-title">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6">
        <h3 id="confirm-user-action-title" className="text-xl font-bold text-gray-900 mb-3">{style.title}</h3>
        <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-800 mb-4">
          <div className="font-semibold">{name}</div>
          {user.email ? <div className="text-gray-600">{user.email}</div> : null}
          <div className="text-gray-600">
            Tenant ID: <span className="font-mono">{user.tenantId || 'N/A'}</span> · Role: {user.userRole || 'NOT SET'} · Status: {user.userStatus || 'NOT SET'}
          </div>
        </div>
        {action.kind === 'approve' && (
          <p className="text-sm text-gray-700">Their status becomes <strong>APPROVED</strong> in this tenant.</p>
        )}
        {action.kind === 'reject' && (
          <p className="text-sm text-gray-700">Their status becomes <strong>REJECTED</strong> in this tenant. You can approve them again later.</p>
        )}
        {action.kind === 'delete' && (
          <p className="text-sm text-red-700">
            This removes their profile from tenant <strong>{user.tenantId || 'N/A'}</strong> and <strong>cannot be undone</strong>. Their
            profiles in other tenants are not touched. If they have tickets, media or other records, the delete is refused; set
            their status to INACTIVE or BANNED instead.
          </p>
        )}
        <div className="flex gap-3 mt-6">
          <AdminLabeledIconButton
            label="Cancel"
            intent="cancel"
            disabled={busy}
            onClick={onCancel}
            className="flex-1 w-full min-w-0"
          />
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`flex-1 h-12 rounded-xl font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${style.tone}`}
          >
            {busy ? 'Working…' : style.button}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

const renderRoleBadge = (role: string | null | undefined) => {
  const baseClasses = 'px-2 py-1 text-xs font-semibold rounded-full';
  switch (role) {
    case 'SUPER_ADMIN':
      return <span className={`bg-blue-100 text-blue-800 ${baseClasses}`}>SUPER_ADMIN</span>;
    case 'ADMIN':
      return <span className={`bg-blue-100 text-blue-800 ${baseClasses}`}>ADMIN</span>;
    case 'GAS_STATION_ADMIN':
      return <span className={`bg-teal-100 text-teal-800 ${baseClasses}`}>GAS_STATION_ADMIN</span>;
    case 'GAS_STATION_MANAGER':
      return <span className={`bg-cyan-100 text-cyan-800 ${baseClasses}`}>GAS_STATION_MANAGER</span>;
    case 'ORGANIZER':
      return <span className={`bg-purple-100 text-purple-800 ${baseClasses}`}>ORGANIZER</span>;
    case 'VOLUNTEER':
      return <span className={`bg-gray-100 text-gray-800 ${baseClasses}`}>VOLUNTEER</span>;
    case 'MEMBER':
      return <span className={`bg-gray-100 text-gray-800 ${baseClasses}`}>MEMBER</span>;
    default:
      return <span className={`bg-gray-100 text-gray-500 italic ${baseClasses}`}>{role || 'NOT SET'}</span>;
  }
};

const renderEnvironmentBadge = (environment: string | null | undefined) => {
  const baseClasses = 'px-2 py-1 text-xs font-semibold rounded-full';
  switch (environment) {
    case 'PRODUCTION':
      return <span className={`bg-green-100 text-green-800 ${baseClasses}`} title="Signed up with the live Clerk keys">PRODUCTION</span>;
    case 'DEVELOPMENT':
      return <span className={`bg-amber-100 text-amber-800 ${baseClasses}`} title="Signed up on a hosted dev site with Clerk test keys">DEVELOPMENT</span>;
    case 'LOCAL':
      return <span className={`bg-purple-100 text-purple-800 ${baseClasses}`} title="Signed up on localhost with Clerk test keys">LOCAL</span>;
    default:
      return <span className={`bg-gray-100 text-gray-500 italic ${baseClasses}`} title="Not recorded for this profile">UNKNOWN</span>;
  }
};

const renderStatusBadge = (status: string | null | undefined) => {
  const baseClasses = 'px-2 py-1 text-xs font-semibold rounded-full';
  switch (status) {
    case 'ACTIVE':
    case 'APPROVED':
      return <span className={`bg-green-100 text-green-800 ${baseClasses}`}>{status}</span>;
    case 'PENDING_APPROVAL':
      return <span className={`bg-yellow-100 text-yellow-800 ${baseClasses}`}>PENDING_APPROVAL</span>;
    case 'INACTIVE':
      return <span className={`bg-gray-100 text-gray-500 ${baseClasses}`}>INACTIVE</span>;
    case 'SUSPENDED':
      return <span className={`bg-orange-100 text-orange-800 ${baseClasses}`}>SUSPENDED</span>;
    case 'BANNED':
      return <span className={`bg-red-100 text-red-800 ${baseClasses}`}>BANNED</span>;
    case 'REJECTED':
      return <span className={`bg-red-100 text-red-800 ${baseClasses}`}>REJECTED</span>;
    default:
      return <span className={`bg-gray-100 text-gray-500 italic ${baseClasses}`}>{status || 'NOT SET'}</span>;
  }
};

const MU_TH =
  'px-3 sm:px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-r border-gray-300 last:border-r-0 whitespace-nowrap';
const MU_TD = 'px-3 sm:px-4 py-2.5 text-sm text-gray-900 border-r border-gray-200 last:border-r-0 align-middle whitespace-nowrap';
const VIEW_FIELD_LABELS: Record<string, string> = {
  id: 'Profile ID',
  tenantId: 'Tenant ID',
  userId: 'Clerk user ID',
  firstName: 'First name',
  lastName: 'Last name',
  email: 'Email',
  phone: 'Phone',
  addressLine1: 'Address line 1',
  addressLine2: 'Address line 2',
  city: 'City',
  state: 'State',
  zipCode: 'ZIP code',
  country: 'Country',
  notes: 'Notes',
  familyName: 'Family name',
  cityTown: 'City / town',
  district: 'District',
  educationalInstitution: 'Educational institution',
  profileImageUrl: 'Profile image URL',
  isEmailSubscribed: 'Email subscribed',
  emailSubscriptionToken: 'Email subscription token',
  isEmailSubscriptionTokenUsed: 'Subscription token used',
  userStatus: 'Status',
  userRole: 'Primary role',
  clerkEnvironment: 'Clerk environment',
  reviewedByAdminAt: 'Reviewed at',
  reviewedByAdminId: 'Reviewed by admin ID',
  createdAt: 'Created at',
  updatedAt: 'Updated at',
};

const VIEW_FIELD_SECTIONS: { title: string; keys: (keyof UserProfileDTO)[] }[] = [
  { title: 'Account', keys: ['userId', 'clerkEnvironment', 'userRole', 'userStatus'] },
  {
    title: 'Contact',
    keys: ['email', 'phone', 'addressLine1', 'addressLine2', 'city', 'state', 'zipCode', 'country', 'notes'],
  },
  {
    title: 'India-related',
    keys: ['familyName', 'cityTown', 'district', 'educationalInstitution'],
  },
  {
    title: 'Preferences',
    keys: ['isEmailSubscribed', 'emailSubscriptionToken', 'isEmailSubscriptionTokenUsed', 'profileImageUrl'],
  },
  { title: 'Audit', keys: ['reviewedByAdminId', 'reviewedByAdminAt', 'createdAt', 'updatedAt'] },
];

const VIEW_KNOWN_KEYS = new Set<string>([
  'userRoles',
  'id',
  'tenantId',
  'firstName',
  'lastName',
  ...VIEW_FIELD_SECTIONS.flatMap((s) => s.keys as string[]),
]);

function labelForField(key: string): string {
  if (VIEW_FIELD_LABELS[key]) return VIEW_FIELD_LABELS[key];
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (c) => c.toUpperCase())
    .trim();
}

function formatFieldValue(key: string, value: unknown): ReactNode {
  if (value === null || value === undefined || value === '') {
    return <span className="italic text-gray-400">(empty)</span>;
  }
  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }
  if (
    typeof value === 'string' &&
    (key.endsWith('At') || key === 'createdAt' || key === 'updatedAt') &&
    /^\d{4}-\d{2}-\d{2}/.test(value)
  ) {
    try {
      return new Date(value).toLocaleString();
    } catch {
      return value;
    }
  }
  if (key === 'clerkEnvironment') {
    return renderEnvironmentBadge(String(value));
  }
  if (key === 'userStatus') {
    return renderStatusBadge(String(value));
  }
  if (key === 'userRole') {
    return renderRoleBadge(String(value));
  }
  if (typeof value === 'object') {
    return <span className="font-mono text-xs break-all">{JSON.stringify(value)}</span>;
  }
  return <span className="break-all">{String(value)}</span>;
}

function userInitials(user: UserProfileDTO): string {
  const first = (user.firstName || '').trim().charAt(0);
  const last = (user.lastName || '').trim().charAt(0);
  if (first || last) return `${first}${last}`.toUpperCase();
  const email = (user.email || '').trim().charAt(0);
  return (email || 'U').toUpperCase();
}

function truncateId(value: string | undefined | null, max = 18): string {
  if (!value) return 'N/A';
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1)}…`;
}

function ViewFieldRow({ fieldKey, value }: { fieldKey: string; value: unknown }) {
  return (
    <div className="flex flex-col sm:flex-row sm:gap-4 border-b border-gray-100 last:border-b-0 py-3 text-sm">
      <dt className="w-full sm:w-48 flex-shrink-0 font-medium text-gray-600">{labelForField(fieldKey)}</dt>
      <dd className="min-w-0 text-gray-900 mt-0.5 sm:mt-0">{formatFieldValue(fieldKey, value)}</dd>
    </div>
  );
}

function ViewFieldSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-gray-200 bg-slate-50/80 overflow-hidden">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-700 px-4 py-2.5 border-b border-gray-200 bg-white/70">
        {title}
      </h3>
      <div className="px-4">{children}</div>
    </section>
  );
}

/** Read-only details of one profile, with every role it holds (user_role plus user_profile_access_role rows). */
function ViewUserModal({ user, onClose }: { user: UserProfileDTO; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const roles = rolesOfProfile(user);
  const name =
    `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email || `User #${user.id}`;
  const otherEntries = Object.entries(user).filter(
    ([key]) => !VIEW_KNOWN_KEYS.has(key) && key !== 'clerkInCurrentInstance' && key !== 'displayClerkEnvironment',
  );
  const clerkId = user.userId || '';

  return ReactDOM.createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="view-user-title"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 px-5 sm:px-6 pt-5 pb-4 border-b border-gray-200 bg-white rounded-t-2xl">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className="flex-shrink-0 w-12 h-12 rounded-full bg-blue-100 text-blue-700 font-semibold text-lg flex items-center justify-center"
              aria-hidden="true"
            >
              {userInitials(user)}
            </div>
            <div className="min-w-0">
              <h2 id="view-user-title" className="text-xl sm:text-2xl font-bold text-gray-900 truncate">
                {name}
              </h2>
              {user.email ? (
                <p className="text-sm text-gray-600 truncate">{user.email}</p>
              ) : null}
              <div className="flex flex-wrap items-center gap-2 mt-2">
                {renderStatusBadge(user.userStatus)}
                {renderRoleBadge(user.userRole)}
                {renderEnvironmentBadge(user.displayClerkEnvironment ?? user.clerkEnvironment)}
              </div>
              <p className="text-xs text-gray-500 mt-2">
                Profile #{user.id} · Tenant{' '}
                <span className="font-mono">{user.tenantId || 'N/A'}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            className="flex-shrink-0 cursor-pointer w-10 h-10 rounded-lg bg-red-100 hover:bg-red-200 flex items-center justify-center transition-all duration-300 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2"
            onClick={onClose}
            aria-label="Close"
            title="Close"
          >
            <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {/* Summary chips */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">Profile ID</div>
              <div className="mt-1 font-mono text-sm font-semibold text-blue-900">{user.id}</div>
            </div>
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-indigo-700">Tenant</div>
              <div className="mt-1 font-mono text-sm font-semibold text-indigo-900 break-all">
                {user.tenantId || 'N/A'}
              </div>
            </div>
            <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3" title={clerkId || undefined}>
              <div className="text-xs font-semibold uppercase tracking-wide text-teal-700">Clerk user ID</div>
              <div className="mt-1 font-mono text-sm font-semibold text-teal-900 break-all">
                {truncateId(clerkId, 24)}
              </div>
            </div>
          </div>

          {/* Roles */}
          <ViewFieldSection title={`Roles (${roles.length})`}>
            <div className="py-3">
              {roles.length === 0 ? (
                <p className="text-sm italic text-gray-500">No roles assigned.</p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-3 py-2.5 text-left text-xs font-medium text-gray-500 uppercase">Role</th>
                        <th className="px-3 py-2.5 text-left text-xs font-medium text-gray-500 uppercase">Primary</th>
                        <th className="px-3 py-2.5 text-left text-xs font-medium text-gray-500 uppercase">Tenant ID</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {roles.map((role) => (
                        <tr key={role} className="hover:bg-gray-50 transition-colors duration-150">
                          <td className="px-3 py-2.5">{renderRoleBadge(role)}</td>
                          <td className="px-3 py-2.5 text-gray-800">
                            {role === user.userRole ? 'Yes (primary)' : 'No'}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-xs text-gray-700">
                            {user.tenantId || 'N/A'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="mt-2 text-xs text-gray-500">
                Roles come from this profile&apos;s primary role and access-role rows. Use Edit to change them.
              </p>
            </div>
          </ViewFieldSection>

          {/* Grouped fields */}
          {VIEW_FIELD_SECTIONS.map((section) => (
            <ViewFieldSection key={section.title} title={section.title}>
              <dl>
                {section.keys.map((key) => (
                  <ViewFieldRow
                    key={String(key)}
                    fieldKey={String(key)}
                    value={
                      key === 'clerkEnvironment'
                        ? (user.displayClerkEnvironment ?? user.clerkEnvironment)
                        : (user as unknown as Record<string, unknown>)[key as string]
                    }
                  />
                ))}
              </dl>
            </ViewFieldSection>
          ))}

          {/* Future / unknown DTO fields */}
          {otherEntries.length > 0 ? (
            <details className="rounded-xl border border-gray-200 bg-slate-50/80 overflow-hidden group">
              <summary className="cursor-pointer list-none px-4 py-2.5 border-b border-gray-200 bg-white/70 text-sm font-semibold uppercase tracking-wide text-gray-700 flex items-center justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">
                <span>Other fields ({otherEntries.length})</span>
                <svg
                  className="w-4 h-4 text-gray-500 transition-transform duration-200 group-open:rotate-180"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </summary>
              <dl className="px-4">
                {otherEntries.map(([key, value]) => (
                  <ViewFieldRow key={key} fieldKey={key} value={value} />
                ))}
              </dl>
            </details>
          ) : null}
        </div>

        {/* Sticky footer */}
        <div className="sticky bottom-0 z-10 flex flex-col sm:flex-row gap-3 px-5 sm:px-6 py-4 border-t border-gray-200 bg-white rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 cursor-pointer flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2"
            title="Close"
            aria-label="Close"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <span className="font-semibold text-blue-700">Close</span>
          </button>
          <Link
            href={`/admin/manage-usage/${user.id}/edit`}
            onClick={onClose}
            className="flex-1 cursor-pointer flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-400 focus-visible:ring-offset-2"
            title="Edit user"
            aria-label="Edit user"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                />
              </svg>
            </div>
            <span className="font-semibold text-green-700">Edit user</span>
          </Link>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function ManageUsageClient({ adminProfile }: { adminProfile: UserProfileDTO | null }) {
  const tenantId = useAdminTenantId();
  const { isPlatformSuperAdmin, canQueryAllTenants } = useAdminAccess();
  // Platform super admin with no tenant selected: the list spans every tenant.
  const listingAllTenants = canQueryAllTenants && !tenantId;
  const [roleOptions, setRoleOptions] = useState(() =>
    rolesAssignableByCaller(FALLBACK_ACCESS_ROLES, false),
  );
  useEffect(() => {
    setRoleOptions(rolesAssignableByCaller(FALLBACK_ACCESS_ROLES, isPlatformSuperAdmin));
    fetchAssignableAccessRoles(tenantId)
      .then((rows) => {
        if (rows.length > 0) {
          setRoleOptions(
            rolesAssignableByCaller(
              rows.map((row) => ({ code: row.code, label: row.label || row.code })),
              isPlatformSuperAdmin,
            ),
          );
        }
      })
      .catch(() => {});
  }, [tenantId, isPlatformSuperAdmin]);
  const [users, setUsers] = useState<UserProfileDTO[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [search, setSearch] = useState('');
  const [searchField, setSearchField] = useState('all');
  const [status, setStatus] = useState('');
  const [role, setRole] = useState('');
  const [loading, setLoading] = useState(false);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingUserAction | null>(null);
  const [hoveredUserId, setHoveredUserId] = useState<number | null>(null);
  const [popoverAnchor, setPopoverAnchor] = useState<DOMRect | null>(null);
  const [popoverUser, setPopoverUser] = useState<UserProfileDTO | null>(null);
  const tooltipTimer = useRef<NodeJS.Timeout | null>(null);
  const [viewUser, setViewUser] = useState<UserProfileDTO | null>(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkMessage, setBulkMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [page, setPage] = useState(1); // 1-indexed for UI
  /** Rows whose Clerk user id belongs to the other Clerk instance (dev vs prod) are hidden unless this is on. */
  const [showOtherClerkEnv, setShowOtherClerkEnv] = useState(false);
  const visibleUsers = showOtherClerkEnv ? users : users.filter((u) => u.clerkInCurrentInstance !== false);
  const hiddenOtherEnvCount = users.length - visibleUsers.length;
  const pageSize = 10;
  /** Only the newest request may update the table, so a slow earlier search cannot overwrite it. */
  const fetchSequence = useRef(0);

  // Fetch users (paginated)
  async function fetchUsers() {
    const sequence = ++fetchSequence.current;
    setLoading(true);
    try {
      const { data, totalCount } = await fetchUsersServer({
        search,
        searchField,
        status,
        role,
        page,
        pageSize,
        tenantId,
      });
      if (sequence !== fetchSequence.current) return;

      // Support both pageable and array fallback
      if (Array.isArray(data)) {
        setUsers(data);
        setTotalUsers(totalCount || data.length);
      } else if (data && Array.isArray(data.content)) {
        setUsers(data.content);
        setTotalUsers(totalCount || data.totalElements || data.total || 0);
      } else {
        setUsers([]);
        setTotalUsers(0);
      }
    } catch (error) {
      if (sequence !== fetchSequence.current) return;
      console.error("Failed to fetch users:", error);
      setUsers([]);
      setTotalUsers(0);
    } finally {
      if (sequence === fetchSequence.current) setLoading(false);
    }
  }

  const handleNextPage = () => {
    if (page * pageSize < totalUsers) {
      setPage(page + 1);
    }
  };

  const handlePrevPage = () => {
    if (page > 1) {
      setPage(page - 1);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [tenantId]);

  useEffect(() => {
    fetchUsers();
  }, [search, searchField, status, role, page, tenantId]);

  // Helper to build a complete UserProfileDTO for PATCH
  function buildPatchedUser(user: UserProfileDTO, patch: Partial<UserProfileDTO>): UserProfileDTO {
    return {
      id: user.id,
      userId: user.userId,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone,
      addressLine1: user.addressLine1,
      addressLine2: user.addressLine2,
      city: user.city,
      state: user.state,
      zipCode: user.zipCode,
      country: user.country,
      notes: user.notes,
      familyName: user.familyName,
      cityTown: user.cityTown,
      district: user.district,
      educationalInstitution: user.educationalInstitution,
      profileImageUrl: user.profileImageUrl,
      userRole: user.userRole,
      userStatus: user.userStatus,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      tenantId: user.tenantId,
      reviewedByAdminId: user.reviewedByAdminId,
      reviewedByAdminAt: user.reviewedByAdminAt,
      ...patch,
    };
  }

  async function handleApprove(user: UserProfileDTO) {
    if (!user.id) {
      setBulkMessage('Selected user record missing id.');
      return;
    }
    if (!adminProfile?.id) {
      setBulkMessage('Admin profile not loaded. Please refresh and try again.');
      // Soft fallback: allow approve when admin profile missing id is not required
      // return; // uncomment to enforce strict requirement
    }
    setApprovingId(user.id);
    try {
      const now = new Date().toISOString();
      const payload = buildPatchedUser(user, {
        userStatus: 'APPROVED',
        reviewedByAdminId: adminProfile?.id ?? undefined,
        reviewedByAdminAt: now,
        updatedAt: now,
      });
      const res = await patchUserProfileServer(user.id, payload, user.tenantId || tenantId);
      if (res && !res.error) {
        setUsers(users => users.map(u => u.id === user.id ? { ...u, userStatus: 'APPROVED', reviewedByAdminId: adminProfile?.id, reviewedByAdminAt: now, updatedAt: now } : u));
      } else {
        setBulkMessage('Approve failed: ' + (res?.error || 'Unknown error'));
        setTimeout(() => setBulkMessage(null), 4000);
      }
    } catch (err: any) {
      setBulkMessage('Approve error: ' + (err?.message || err));
      setTimeout(() => setBulkMessage(null), 4000);
    } finally {
      setApprovingId(null);
    }
  }

  async function handleReject(user: UserProfileDTO) {
    if (!user.id) {
      setBulkMessage('Selected user record missing id.');
      return;
    }
    if (!adminProfile?.id) {
      setBulkMessage('Admin profile not loaded. Please refresh and try again.');
      // return; // uncomment to enforce strict requirement
    }
    setRejectingId(user.id);
    try {
      const now = new Date().toISOString();
      const payload = buildPatchedUser(user, {
        userStatus: 'REJECTED',
        reviewedByAdminId: adminProfile?.id ?? undefined,
        reviewedByAdminAt: now,
        updatedAt: now,
      });
      const res = await patchUserProfileServer(user.id, payload, user.tenantId || tenantId);
      if (res && !res.error) {
        setUsers(users => users.map(u => u.id === user.id ? { ...u, userStatus: 'REJECTED', reviewedByAdminId: adminProfile?.id, reviewedByAdminAt: now, updatedAt: now } : u));
      } else {
        setBulkMessage('Reject failed: ' + (res?.error || 'Unknown error'));
        setTimeout(() => setBulkMessage(null), 4000);
      }
    } catch (err: any) {
      setBulkMessage('Reject error: ' + (err?.message || err));
      setTimeout(() => setBulkMessage(null), 4000);
    } finally {
      setRejectingId(null);
    }
  }

  async function handleDelete(user: UserProfileDTO) {
    if (!user.id) {
      setBulkMessage('Selected user record missing id.');
      return;
    }
    setDeletingId(user.id);
    try {
      const res = await deleteUserProfileServer(user.id, user.tenantId || tenantId);
      if (res.ok) {
        await fetchUsers();
      } else {
        setBulkMessage(res.error);
        setTimeout(() => setBulkMessage(null), 8000);
      }
    } catch (err: any) {
      setBulkMessage('Delete error: ' + (err?.message || err));
      setTimeout(() => setBulkMessage(null), 8000);
    } finally {
      setDeletingId(null);
    }
  }

  async function runPendingAction() {
    const action = pendingAction;
    if (!action) return;
    if (action.kind === 'approve') await handleApprove(action.user);
    else if (action.kind === 'reject') await handleReject(action.user);
    else if (action.kind === 'delete') await handleDelete(action.user);
    setPendingAction(null);
  }

  const pendingActionBusy =
    pendingAction != null &&
    (approvingId === pendingAction.user.id ||
      rejectingId === pendingAction.user.id ||
      deletingId === pendingAction.user.id);

  async function handleBulkUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBulkMessage(null);
    setBulkLoading(true);
    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      let rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
      if (!Array.isArray(rows)) {
        rows = [rows];
      }
      const users = rows.map((row: any, i: number) => {
        const now = new Date().toISOString();
        const getUniqueId = () =>
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? 'bulk_' + crypto.randomUUID()
            : 'bulk_' + Date.now() + '_' + i;
        return {
          userId: row.userId && String(row.userId).trim() ? row.userId : getUniqueId(),
          createdAt: row.createdAt && String(row.createdAt).trim() ? row.createdAt : now,
          updatedAt: row.updatedAt && String(row.updatedAt).trim() ? row.updatedAt : now,
          firstName: row.firstName || "",
          lastName: row.lastName || "",
          email: row.email || "",
          phone: row.phone || "",
          addressLine1: row.addressLine1 || "",
          addressLine2: row.addressLine2 || "",
          city: row.city || "",
          state: row.state || "",
          zipCode: row.zipCode ? String(row.zipCode) : "",
          country: row.country || "",
          notes: row.notes || "",
          familyName: row.familyName || "",
          cityTown: row.cityTown || "",
          district: row.district || "",
          educationalInstitution: row.educationalInstitution || "",
          profileImageUrl: row.profileImageUrl || "",
          userRole: row.userRole || "MEMBER",
          userStatus: row.userStatus || "pending",
        };
      });
      if (!isPlatformSuperAdmin && users.some((u) => isSuperAdminRole(u.userRole))) {
        setBulkMessage('Only a Super Admin can create or assign SUPER_ADMIN via bulk upload.');
        return;
      }
      const res = await bulkUploadUsersServer(users, tenantId);
      if (res && !res.error) {
        setBulkMessage('Bulk upload successful!');
        fetchUsers();
        setTimeout(() => setBulkMessage(null), 4000);
      } else {
        setBulkMessage('Bulk upload failed: ' + (res?.error || 'Unknown error'));
      }
    } catch (err: any) {
      setBulkMessage('Bulk upload error: ' + err.message);
    } finally {
      setBulkLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  const handleMouseEnter = (user: UserProfileDTO, e: React.MouseEvent) => {
    if (tooltipTimer.current) {
      clearTimeout(tooltipTimer.current);
    }
    setPopoverUser(user);
    setPopoverAnchor((e.currentTarget as HTMLElement).getBoundingClientRect());
  };

  const handleMouseLeave = () => {
    tooltipTimer.current = setTimeout(() => {
      setPopoverUser(null);
    }, 200);
  };

  const startEntry = (page - 1) * pageSize + 1;
  const endEntry = Math.min(page * pageSize, totalUsers);
  const totalPages = Math.ceil(totalUsers / pageSize) || 1;

  return (
    <AdminPageShell maxWidth="none">
      <AdminNavigation
        contextLine={
          listingAllTenants
            ? 'User profiles across all tenants — roles, approval status, and contact details.'
            : 'User profiles for this tenant — roles, approval status, and contact details.'
        }
      />
      <AdminBreadcrumb
        accent="indigo-teal"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Manage Users', tone: 'indigo' },
        ]}
      />
      <AdminPageHero
        tone="indigo-teal"
        badges={[
          { label: 'User management', tone: 'indigo', uppercase: true },
          ...(listingAllTenants
            ? [{ label: 'All tenants', tone: 'teal' as const }]
            : tenantId
              ? [{ label: `Tenant: ${tenantId}`, tone: 'sky' as const }]
              : []),
          { label: `${totalUsers} total`, tone: 'emerald' },
        ]}
        title="Manage Users"
        titleAddon={
          <ManageUsageAdminGuidance showHelp showBanner={false} className="flex justify-center sm:justify-end" />
        }
        description="Manage user profiles, roles, and statuses for your organization."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={bulkLoading || listingAllTenants}
              className="flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
              title={listingAllTenants ? 'Select a Tenant ID first. Uploaded users are added to one tenant.' : 'Bulk Upload User List'}
              aria-label="Bulk Upload User List"
              type="button"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                </svg>
              </div>
              <span className="font-semibold text-green-700">{bulkLoading ? 'Uploading...' : 'Bulk Upload User List'}</span>
            </button>
            <input type="file" ref={fileInputRef} onChange={handleBulkUpload} className="hidden" accept=".xlsx" />
            <a
              href="https://eventapp-media-bucket.s3.us-east-2.amazonaws.com/media/users_profile_list_bulk_upload_template/users_profile_list_bulk_upload_template.xlsx"
              download="users_profile_list_bulk_upload_template.xlsx"
              className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
              title="Download Bulk Upload Template File"
              aria-label="Download Bulk Upload Template File"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700">Download Bulk Upload Template File</span>
            </a>
          </div>
        }
        footer={
          listingAllTenants ? (
            <p className="text-sm text-indigo-900/90">
              Showing users from all tenants. Search by name, email, or phone across every tenant, or pick a Tenant ID to narrow the list. Bulk upload needs a Tenant ID.
            </p>
          ) : undefined
        }
      />

      <div className="mb-6">
        <ManageUsageAdminGuidance showHelp={false} showBanner />
      </div>

      {/* Filter and Action Controls */}
      <AdminViewSectionCard
        title="Search & Filter Users"
        subtitle="Combine tenant filter, search query, role, and approval status."
        tone={ADMIN_VIEW_TONES.sky}
        className="mb-6"
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
          </svg>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 items-end">
          {/* Tenant ID Filter – combine with other fields for "e.g. first name in this tenant" */}
          <AdminTenantFilterField />

          {/* Search Input */}
          <div className="flex flex-col min-w-0">
            <label className="block text-sm font-medium text-gray-700 mb-1 whitespace-nowrap leading-5">
              Search
            </label>
            <div className="flex h-12 min-w-0">
              <select
                value={searchField}
                onChange={(e) => {
                  setSearchField(e.target.value);
                  setPage(1);
                }}
                className="box-border h-12 shrink-0 border border-gray-400 border-r-0 rounded-l-xl focus:ring-blue-500 focus:border-blue-500 px-3 text-base bg-white"
                aria-label="Search by field"
              >
                {SEARCH_FIELDS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
              </select>
              <div className="relative min-w-0 flex-1">
                <input
                  type="text"
                  placeholder={
                    searchField === 'all'
                      ? 'Name, email, phone or user ID...'
                      : `Search by ${SEARCH_FIELDS.find(f => f.value === searchField)?.label}...`
                  }
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="box-border block h-12 w-full min-w-0 border border-gray-400 rounded-r-xl focus:ring-blue-500 focus:border-blue-500 px-4 pr-10 text-base bg-white"
                />
                {search ? (
                  <SearchFieldClearButton
                    label="Clear user search"
                    onClear={() => {
                      setSearch('');
                      setPage(1);
                    }}
                  />
                ) : null}
              </div>
            </div>
          </div>

          {/* Status Filter (tenant-scoped) */}
          <div className="flex flex-col min-w-0">
            <label htmlFor="manage-usage-status" className="block text-sm font-medium text-gray-700 mb-1 whitespace-nowrap leading-5">
              Status
            </label>
            <select
              id="manage-usage-status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="box-border block w-full h-12 border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 text-base bg-white"
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="PENDING_APPROVAL">Pending Approval</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="BANNED">Banned</option>
              <option value="REJECTED">Rejected</option>
              <option value="APPROVED">Approved</option>
            </select>
          </div>

          {/* Role Filter (tenant-scoped) */}
          <div className="flex flex-col min-w-0">
            <label htmlFor="manage-usage-role" className="block text-sm font-medium text-gray-700 mb-1 whitespace-nowrap leading-5">
              Role
            </label>
            <select
              id="manage-usage-role"
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                setPage(1);
              }}
              className="box-border block w-full h-12 border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 text-base bg-white"
            >
              <option value="">All Roles</option>
              {roleOptions.map((option) => (
                <option key={option.code} value={option.code}>{option.label}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-700">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-gray-400"
              checked={showOtherClerkEnv}
              onChange={(e) => setShowOtherClerkEnv(e.target.checked)}
            />
            Show users from the other Clerk environment
          </label>
          {!showOtherClerkEnv && hiddenOtherEnvCount > 0 && (
            <span className="text-gray-500">
              {hiddenOtherEnvCount} {hiddenOtherEnvCount === 1 ? 'row' : 'rows'} on this page hidden: the same person signed in through the other Clerk environment.
            </span>
          )}
        </div>
        {bulkMessage && <p className="mt-2 text-sm text-center text-red-600">{bulkMessage}</p>}
      </AdminViewSectionCard>

      {/* Users Table */}
      <AdminViewSectionCard
        title="User Profiles"
        subtitle={`Showing ${users.length} of ${totalUsers} matching user profiles.`}
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
          </svg>
        }
      >
        {/* Rainbow Gradient Scrollbar CSS */}
        <style dangerouslySetInnerHTML={{
          __html: `
            .table-scroll-container {
              overflow-x: auto !important;
              overflow-y: visible !important;
              scrollbar-width: thin !important;
              scrollbar-color: #EC4899 #FCE7F3 !important;
              -ms-overflow-style: -ms-autohiding-scrollbar !important;
            }

            /* WebKit browsers (Chrome, Safari, Edge) */
            .table-scroll-container::-webkit-scrollbar {
              height: 20px !important; /* Larger for visibility */
              display: block !important;
              -webkit-appearance: none !important;
              appearance: none !important;
            }

            .table-scroll-container::-webkit-scrollbar-track {
              background: linear-gradient(90deg, #DBEAFE, #E9D5FF, #FCE7F3, #FED7AA) !important;
              border-radius: 10px !important;
              -webkit-box-shadow: inset 0 0 6px rgba(0,0,0,0.15) !important;
              box-shadow: inset 0 0 6px rgba(0,0,0,0.15) !important;
            }

            .table-scroll-container::-webkit-scrollbar-thumb {
              background: linear-gradient(90deg, #3B82F6, #8B5CF6, #EC4899, #F97316) !important;
              border-radius: 10px !important;
              border: 4px solid #F3F4F6 !important;
              -webkit-box-shadow: inset 0 0 6px rgba(0,0,0,0.4) !important;
              box-shadow: inset 0 0 6px rgba(0,0,0,0.4) !important;
              min-width: 50px !important; /* CRITICAL: Ensures thumb is always visible */
              background-clip: padding-box !important;
            }

            .table-scroll-container::-webkit-scrollbar-thumb:hover {
              background: linear-gradient(90deg, #2563EB, #7C3AED, #DB2777, #EA580C) !important;
              border-color: #E5E7EB !important;
            }

            .table-scroll-container::-webkit-scrollbar-thumb:active {
              background: linear-gradient(90deg, #1D4ED8, #6D28D9, #BE185D, #C2410C) !important;
              border-color: #D1D5DB !important;
            }

            .table-scroll-container::-webkit-scrollbar-button {
              display: none !important;
            }

            .table-scroll-container::-webkit-scrollbar-corner {
              background: #E0E7FF !important;
            }

            /* Actions stay visible on the left while the table scrolls sideways. */
            .manage-usage-sticky-actions {
              position: sticky;
              left: 0;
              z-index: 2;
              box-shadow: 2px 0 0 #D1D5DB;
            }
          `
        }} />

        <AdminMobileCardList>
          {loading && Array.from({ length: Math.min(pageSize, 5) }).map((_, i) => (
            <div key={`m-skel-${i}`} className="rounded-xl border-2 border-indigo-200 bg-white p-4 animate-pulse space-y-3">
              <div className="h-4 bg-gray-200 rounded w-2/3" />
              <div className="h-3 bg-gray-200 rounded w-1/2" />
              <div className="h-10 bg-gray-200 rounded w-full" />
            </div>
          ))}
          {!loading && visibleUsers.map((user) => {
            const userRolesList = rolesOfProfile(user).length > 0 ? rolesOfProfile(user) : [user.userRole];
            return (
              <article key={user.id} className="rounded-xl border-2 border-indigo-200 bg-white shadow-sm p-4">
                <div className="flex items-start gap-3 mb-3">
                  <img
                    className="h-10 w-10 flex-shrink-0 rounded-full object-cover"
                    src={user.profileImageUrl || `https://ui-avatars.com/api/?name=${user.firstName}+${user.lastName}&background=random`}
                    alt={`${user.firstName} ${user.lastName}`}
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-bold text-gray-900 break-words">{user.firstName} {user.lastName}</h3>
                    <p className="text-sm text-gray-500 break-all">{user.email}</p>
                  </div>
                  <div className="shrink-0">{renderStatusBadge(user.userStatus)}</div>
                </div>
                <dl className="grid grid-cols-2 gap-2 text-sm text-gray-700 mb-3">
                  <div>
                    <dt className="text-xs font-semibold text-indigo-800 uppercase">Phone</dt>
                    <dd>{user.phone || '—'}</dd>
                  </div>
                  {listingAllTenants && (
                    <div>
                      <dt className="text-xs font-semibold text-indigo-800 uppercase">Tenant</dt>
                      <dd className="font-mono text-xs break-all">{user.tenantId || 'N/A'}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-xs font-semibold text-indigo-800 uppercase">Joined</dt>
                    <dd>{user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-indigo-800 uppercase">Environment</dt>
                    <dd>{renderEnvironmentBadge(user.displayClerkEnvironment ?? user.clerkEnvironment)}</dd>
                  </div>
                </dl>
                <div className="flex flex-wrap gap-1 mb-3">
                  {userRolesList.map((r, i) => (
                    <span key={`${r}-${i}`}>{renderRoleBadge(r)}</span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  <AdminLabeledIconButton label="View" intent="view" size="sm" onClick={() => setViewUser(user)} />
                  <AdminLabeledIconButton label="Edit" intent="edit" size="sm" href={`/admin/manage-usage/${user.id}/edit`} />
                  <AdminLabeledIconButton
                    label="Approve"
                    intent="teal"
                    size="sm"
                    onClick={() => setPendingAction({ kind: 'approve', user })}
                    disabled={approvingId === user.id || user.userStatus === 'ACTIVE' || user.userStatus === 'APPROVED'}
                  />
                  <AdminLabeledIconButton
                    label="Reject"
                    intent="orange"
                    size="sm"
                    onClick={() => setPendingAction({ kind: 'reject', user })}
                    disabled={rejectingId === user.id || user.userStatus === 'REJECTED'}
                  />
                  <AdminLabeledIconButton
                    label="Delete"
                    intent="delete"
                    size="sm"
                    onClick={() => setPendingAction({ kind: 'delete', user })}
                    disabled={deletingId === user.id || (!isPlatformSuperAdmin && isSuperAdminRole(user.userRole))}
                  />
                </div>
              </article>
            );
          })}
          {!loading && visibleUsers.length === 0 && (
            <div className="rounded-xl border-2 border-orange-300 bg-orange-50 p-4 text-center text-orange-700 text-sm">
              {tenantId ? `No users for this tenant` : 'No users found'}
            </div>
          )}
        </AdminMobileCardList>

        {/* Outer wrapper with gradient border — desktop table */}
        <div className="hidden md:block rounded-lg shadow w-full overflow-hidden" style={{
          background: 'linear-gradient(to right, #3B82F6, #8B5CF6, #EC4899, #F97316)',
          padding: '4px'
        }}>
          {/* Inner scroll container with gradient background */}
          <div
            className="w-full table-scroll-container"
            style={{
              overflowX: 'auto',
              overflowY: 'visible',
              WebkitOverflowScrolling: 'touch',
              maxWidth: '100%',
              position: 'relative',
              width: '100%',
              minHeight: '1px',
              background: 'linear-gradient(to right, #3B82F6, #8B5CF6, #EC4899, #F97316)',
              borderRadius: '8px',
              padding: '8px',
            }}
          >
            {/* Table with semi-transparent white background */}
            <table
              className="divide-y divide-gray-300 dark:divide-gray-600 border border-gray-300 dark:border-gray-600"
              style={{
                width: '100%',
                minWidth: 'max-content',
                background: 'rgba(255, 255, 255, 0.95)', /* Semi-transparent white */
                borderRadius: '8px',
                overflow: 'hidden'
              }}
            >
              <thead className="bg-gray-50">
                <tr>
                  <th scope="col" className={`${MU_TH} manage-usage-sticky-actions bg-gray-50`}>Actions</th>
                  <th scope="col" className={MU_TH}>Name / Email</th>
                  <th scope="col" className={MU_TH}>Phone</th>
                  {listingAllTenants && (
                    <th scope="col" className={MU_TH}>Tenant ID</th>
                  )}
                  <th scope="col" className={MU_TH}>Roles</th>
                  <th scope="col" className={MU_TH}>Status</th>
                  <th scope="col" className={MU_TH}>Environment</th>
                  <th scope="col" className={MU_TH}>Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-300">
              {loading && Array.from({ length: pageSize }).map((_, i) => (
                <tr key={`skel-${i}`} className={`${i % 2 === 0 ? 'bg-white' : 'bg-blue-50'} border-b border-gray-300`}>
                  <td className={`${MU_TD} manage-usage-sticky-actions ${i % 2 === 0 ? 'bg-white' : 'bg-blue-50'}`}>
                    <div className="flex items-center gap-1.5">
                      {Array.from({ length: 5 }).map((__, j) => (
                        <div key={j} className="h-10 w-10 bg-gray-200 rounded-lg animate-pulse"></div>
                      ))}
                    </div>
                  </td>
                  <td className={MU_TD}><div className="h-4 bg-gray-200 rounded w-48 animate-pulse"></div></td>
                  <td className={MU_TD}><div className="h-4 bg-gray-200 rounded w-24 animate-pulse"></div></td>
                  {listingAllTenants && (
                    <td className={MU_TD}><div className="h-4 bg-gray-200 rounded w-24 animate-pulse"></div></td>
                  )}
                  <td className={MU_TD}><div className="h-6 bg-gray-200 rounded-full w-20 animate-pulse"></div></td>
                  <td className={MU_TD}><div className="h-6 bg-gray-200 rounded-full w-20 animate-pulse"></div></td>
                  <td className={MU_TD}><div className="h-6 bg-gray-200 rounded-full w-16 animate-pulse"></div></td>
                  <td className={MU_TD}><div className="h-4 bg-gray-200 rounded w-20 animate-pulse"></div></td>
                </tr>
              ))}
              {!loading && visibleUsers.map((user, index) => {
                const rowBg = index % 2 === 0 ? 'bg-white' : 'bg-blue-50';
                const userRolesList = rolesOfProfile(user).length > 0 ? rolesOfProfile(user) : [user.userRole];
                return (
                <tr
                  key={user.id}
                  className={`group ${rowBg} hover:bg-yellow-100 transition-colors border-b border-gray-300 ${user.clerkInCurrentInstance === false ? 'opacity-60' : ''}`}
                  title={user.clerkInCurrentInstance === false ? 'This Clerk user id is from the other Clerk environment' : undefined}
                >
                  <td className={`${MU_TD} manage-usage-sticky-actions ${rowBg} group-hover:bg-yellow-100 transition-colors`}>
                    <div className="flex flex-wrap gap-2 justify-end">
                      <AdminLabeledIconButton
                        label="View"
                        intent="view"
                        size="sm"
                        onClick={() => setViewUser(user)}
                      />
                      <AdminLabeledIconButton
                        label="Edit"
                        intent="edit"
                        size="sm"
                        href={`/admin/manage-usage/${user.id}/edit`}
                      />
                      <AdminLabeledIconButton
                        label="Approve"
                        intent="teal"
                        size="sm"
                        onClick={() => setPendingAction({ kind: 'approve', user })}
                        disabled={
                          approvingId === user.id ||
                          user.userStatus === 'ACTIVE' ||
                          user.userStatus === 'APPROVED'
                        }
                        icon={
                          approvingId === user.id ? (
                            <svg
                              className="w-5 h-5 text-teal-600 animate-spin"
                              fill="none"
                              viewBox="0 0 24 24"
                              aria-hidden="true"
                            >
                              <circle
                                className="opacity-25"
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="4"
                              />
                              <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                              />
                            </svg>
                          ) : (
                            <svg
                              className="w-5 h-5 text-teal-600"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                              aria-hidden="true"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M5 13l4 4L19 7"
                              />
                            </svg>
                          )
                        }
                      />
                      <AdminLabeledIconButton
                        label="Reject"
                        intent="orange"
                        size="sm"
                        onClick={() => setPendingAction({ kind: 'reject', user })}
                        disabled={rejectingId === user.id || user.userStatus === 'REJECTED'}
                        icon={
                          rejectingId === user.id ? (
                            <svg
                              className="w-5 h-5 text-orange-600 animate-spin"
                              fill="none"
                              viewBox="0 0 24 24"
                              aria-hidden="true"
                            >
                              <circle
                                className="opacity-25"
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="4"
                              />
                              <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                              />
                            </svg>
                          ) : undefined
                        }
                      />
                      <AdminLabeledIconButton
                        label="Delete"
                        intent="delete"
                        size="sm"
                        onClick={() => setPendingAction({ kind: 'delete', user })}
                        disabled={
                          deletingId === user.id ||
                          (!isPlatformSuperAdmin && isSuperAdminRole(user.userRole))
                        }
                        icon={
                          deletingId === user.id ? (
                            <svg
                              className="w-5 h-5 text-red-600 animate-spin"
                              fill="none"
                              viewBox="0 0 24 24"
                              aria-hidden="true"
                            >
                              <circle
                                className="opacity-25"
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="4"
                              />
                              <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                              />
                            </svg>
                          ) : undefined
                        }
                      />
                    </div>
                  </td>
                  <td className={MU_TD} onMouseEnter={(e) => handleMouseEnter(user, e)} onMouseLeave={handleMouseLeave}>
                    <div className="flex items-center gap-3">
                      <img className="h-9 w-9 flex-shrink-0 rounded-full object-cover" src={user.profileImageUrl || `https://ui-avatars.com/api/?name=${user.firstName}+${user.lastName}&background=random`} alt={`${user.firstName} ${user.lastName}`} />
                      <div className="min-w-0">
                        <div className="font-medium text-gray-900">{user.firstName} {user.lastName}</div>
                        <div className="text-xs text-gray-500">{user.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className={`${MU_TD} text-xs`}>{user.phone || <span className="text-gray-400">—</span>}</td>
                  {listingAllTenants && (
                    <td className={`${MU_TD} font-mono text-xs text-gray-700`}>{user.tenantId || 'N/A'}</td>
                  )}
                  <td className={MU_TD}>
                    <div className="flex flex-wrap gap-1 max-w-[18rem]">
                      {userRolesList.map((r, i) => (
                        <span key={`${r}-${i}`}>{renderRoleBadge(r)}</span>
                      ))}
                    </div>
                  </td>
                  <td className={MU_TD}>{renderStatusBadge(user.userStatus)}</td>
                  <td className={MU_TD}>{renderEnvironmentBadge(user.displayClerkEnvironment ?? user.clerkEnvironment)}</td>
                  <td className={`${MU_TD} text-xs text-gray-500`}>
                    {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>
        {/* Pagination Controls - Always visible, matching admin page style */}
        <div className="mt-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
            {/* Previous Button */}
            <button
              onClick={handlePrevPage}
              disabled={page <= 1 || loading}
              className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md w-full sm:w-auto min-h-11"
              title="Previous Page"
              aria-label="Previous Page"
              type="button"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
              </svg>
              <span>Previous</span>
            </button>

            {/* Page Info */}
            <div className="px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm text-center">
              <span className="text-sm font-bold text-blue-700">
                Page <span className="text-blue-600">{page}</span> of <span className="text-blue-600">{totalPages}</span>
              </span>
            </div>

            {/* Next Button */}
            <button
              onClick={handleNextPage}
              disabled={page >= totalPages || loading}
              className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md w-full sm:w-auto min-h-11"
              title="Next Page"
              aria-label="Next Page"
              type="button"
            >
              <span>Next</span>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>

          {/* Item Count Text */}
          <div className="text-center mt-3">
            {totalUsers > 0 ? (
              <div className="inline-flex items-center px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
                <span className="text-sm text-gray-700">
                  Showing <span className="font-bold text-blue-600">{startEntry}</span> to <span className="font-bold text-blue-600">{endEntry}</span> of <span className="font-bold text-blue-600">{totalUsers}</span> users
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
                <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-sm font-medium text-orange-700">
                  {tenantId ? 'No users for this tenant' : 'No users found'}
                </span>
                <span className="text-sm text-orange-600">
                  {tenantId
                    ? `[No user_profile rows with tenantId=${tenantId}]`
                    : '[No users match your criteria]'}
                </span>
              </div>
            )}
          </div>
        </div>
      </AdminViewSectionCard>

      {popoverUser && (
        <div
          onMouseEnter={() => {
            if (tooltipTimer.current) clearTimeout(tooltipTimer.current);
          }}
          onMouseLeave={() => {
            tooltipTimer.current = setTimeout(() => {
              setPopoverUser(null);
            }, 200);
          }}
        >
          <UserDetailsTooltip
            user={popoverUser}
            anchorRect={popoverAnchor}
            onClose={() => setPopoverUser(null)}
          />
        </div>
      )}

      {viewUser && <ViewUserModal user={viewUser} onClose={() => setViewUser(null)} />}

      {pendingAction && (
        <ConfirmUserActionDialog
          action={pendingAction}
          busy={pendingActionBusy}
          onConfirm={() => void runPendingAction()}
          onCancel={() => setPendingAction(null)}
        />
      )}
    </AdminPageShell>
  );
}
