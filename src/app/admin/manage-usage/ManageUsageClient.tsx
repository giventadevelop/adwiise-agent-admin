'use client';
import { useEffect, useState, useRef } from 'react';
import type { UserProfileDTO } from '@/types';
import Link from 'next/link';
import ReactDOM from 'react-dom';
// Icons removed - using inline SVGs instead
import * as XLSX from 'xlsx';
import { useAdminAccess, useAdminTenantId } from '../AdminTenantContext';
import AdminTenantFilterField from '../AdminTenantFilterField';
import SearchFieldClearButton from '@/components/admin/SearchFieldClearButton';
import { fetchUsersServer, patchUserProfileServer, bulkUploadUsersServer, deleteUserProfileServer } from './ApiServerActions';
import { fetchAssignableAccessRoles } from '@/app/admin/access-catalogs/ApiServerActions';
import AdminNavigation from '@/components/AdminNavigation';
import { rolesOfProfile } from '@/lib/utils';
import ManageUsageAdminGuidance from '@/components/admin/ManageUsageAdminGuidance';

// Import UserDetailsTooltip and EditUserModal from the same file or extract if needed
// ... (copy UserDetailsTooltip and EditUserModal here or import them)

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

function withCurrentRole(options: { code: string; label: string }[], current?: string | null) {
  if (current && !options.some((option) => option.code === current)) {
    return [{ code: current, label: current }, ...options];
  }
  return options;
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

function EditUserModal({ user, open, onClose, onSave, loading, roleOptions, isPlatformSuperAdmin }: {
  user: UserProfileDTO | null,
  open: boolean,
  onClose: () => void,
  onSave: (updated: Partial<UserProfileDTO>) => void,
  loading?: boolean,
  roleOptions: { code: string; label: string }[],
  isPlatformSuperAdmin: boolean,
}) {
  const [form, setForm] = useState<Partial<UserProfileDTO>>(user ? { ...user, userRoles: rolesOfProfile(user) } : {});
  useEffect(() => {
    setForm(user ? { ...user, userRoles: rolesOfProfile(user) } : {});
  }, [user]);
  if (!open || !user) return null;
  const currentRoles = rolesOfProfile(user);
  const roleLocked =
    !isPlatformSuperAdmin && currentRoles.some(isSuperAdminRole);
  // Keep showing roles the user already has (for example a locked SUPER_ADMIN), but only offer the rest for new assignment.
  const selectableRoles = currentRoles.reduce(
    (options, role) => withCurrentRole(options, role),
    rolesAssignableByCaller(roleOptions, isPlatformSuperAdmin),
  );
  const selectedRoles = form.userRoles ?? [];
  const toggleRole = (code: string) => {
    setForm((f) => {
      const current = f.userRoles ?? [];
      const picked = current.includes(code) ? current.filter((r) => r !== code) : [...current, code];
      // Keep the list in catalog order. The first one (strongest, e.g. ADMIN before MEMBER) becomes the
      // primary user_role, so tenant sites that only read user_role still see an admin as an admin.
      const ordered = selectableRoles.map((o) => o.code).filter((c) => picked.includes(c));
      const primary = ordered[0];
      return { ...f, userRoles: ordered, userRole: primary };
    });
  };
  return ReactDOM.createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-40 p-4 overflow-y-auto">
      <div className="bg-white rounded-lg shadow-md w-full max-w-lg relative my-auto max-h-[90vh] flex flex-col">
        <div className="flex-shrink-0 px-6 pt-6 pb-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold text-gray-900">Edit User</h2>
            <button 
              className="w-10 h-10 rounded-lg bg-red-100 hover:bg-red-200 flex items-center justify-center transition-all duration-300 hover:scale-110" 
              onClick={onClose} 
              aria-label="Close modal"
              title="Close"
            >
              <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-4">
          <form
            id="edit-user-form"
            onSubmit={e => {
              e.preventDefault();
              if (!form.userRoles || form.userRoles.length === 0) return;
              onSave(form);
            }}
            className="space-y-4"
          >
          {/* Editable fields */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">First Name</label>
              <input 
                type="text" 
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base" 
                value={form.firstName || ''} 
                onChange={e => setForm(f => ({ ...f, firstName: e.target.value }))} 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
              <input 
                type="text" 
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base" 
                value={form.lastName || ''} 
                onChange={e => setForm(f => ({ ...f, lastName: e.target.value }))} 
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input 
                type="email" 
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base" 
                value={form.email || ''} 
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))} 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
              <input 
                type="text" 
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base" 
                value={form.phone || ''} 
                onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} 
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Address Line 1</label>
              <input 
                type="text" 
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base" 
                value={form.addressLine1 || ''} 
                onChange={e => setForm(f => ({ ...f, addressLine1: e.target.value }))} 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Address Line 2</label>
              <input 
                type="text" 
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base" 
                value={form.addressLine2 || ''} 
                onChange={e => setForm(f => ({ ...f, addressLine2: e.target.value }))} 
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">City</label>
              <input 
                type="text" 
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base" 
                value={form.city || ''} 
                onChange={e => setForm(f => ({ ...f, city: e.target.value }))} 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">State</label>
              <input 
                type="text" 
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base" 
                value={form.state || ''} 
                onChange={e => setForm(f => ({ ...f, state: e.target.value }))} 
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Zip Code</label>
              <input 
                type="text" 
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base" 
                value={form.zipCode || ''} 
                onChange={e => setForm(f => ({ ...f, zipCode: e.target.value }))} 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Country</label>
              <input 
                type="text" 
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base" 
                value={form.country || ''} 
                onChange={e => setForm(f => ({ ...f, country: e.target.value }))} 
              />
            </div>
          </div>
          {/* India related details section title */}
          <div className="pt-2 pb-1">
            <h3 className="text-lg font-semibold text-gray-900 border-b border-gray-200 mb-2">India related details</h3>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Family Name</label>
              <input 
                type="text" 
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base" 
                value={form.familyName || ''} 
                onChange={e => setForm(f => ({ ...f, familyName: e.target.value }))} 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">City/Town</label>
              <input 
                type="text" 
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base" 
                value={form.cityTown || ''} 
                onChange={e => setForm(f => ({ ...f, cityTown: e.target.value }))} 
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">District</label>
              <input 
                type="text" 
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base" 
                value={form.district || ''} 
                onChange={e => setForm(f => ({ ...f, district: e.target.value }))} 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Educational Institution</label>
              <input 
                type="text" 
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base" 
                value={form.educationalInstitution || ''} 
                onChange={e => setForm(f => ({ ...f, educationalInstitution: e.target.value }))} 
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Profile Image URL</label>
            <input 
              type="text" 
              className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base" 
              value={form.profileImageUrl || ''} 
              onChange={e => setForm(f => ({ ...f, profileImageUrl: e.target.value }))} 
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
            <textarea 
              className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base" 
              rows={3}
              value={form.notes || ''} 
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} 
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <span className="block text-sm font-medium text-gray-700 mb-1">Roles</span>
              <div
                role="group"
                aria-label="Roles"
                className={`mt-1 max-h-56 overflow-y-auto rounded-xl border border-gray-400 bg-white px-3 py-2 space-y-1 ${roleLocked ? 'bg-gray-100' : ''}`}
              >
                {selectableRoles.map((option) => (
                  <label key={option.code} className="flex items-center gap-2 py-1 text-sm text-gray-800">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-gray-400"
                      checked={selectedRoles.includes(option.code)}
                      disabled={roleLocked}
                      onChange={() => toggleRole(option.code)}
                    />
                    <span>{option.label}</span>
                    {form.userRole === option.code && selectedRoles.length > 1 ? (
                      <span className="ml-auto text-xs font-semibold text-blue-700">primary</span>
                    ) : null}
                  </label>
                ))}
              </div>
              {selectedRoles.length === 0 ? (
                <p className="mt-1.5 text-xs font-semibold text-red-600">Pick at least one role.</p>
              ) : null}
              <p className="mt-1.5 text-xs text-gray-500 leading-snug">
                A user can hold several roles, for example Gas Station Admin and Retail Owner.{' '}
                {roleLocked ? (
                  <>Only a Super Admin can change a SUPER_ADMIN user.</>
                ) : !isPlatformSuperAdmin ? (
                  <>Only a Super Admin can promote someone to <strong>SUPER_ADMIN</strong>.</>
                ) : (
                  <>
                    For gas station tenants, use <strong>GAS_STATION_ADMIN</strong> (all locations) or{' '}
                    <strong>GAS_STATION_MANAGER</strong> (assigned locations via Gas Station → Location access).
                  </>
                )}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <select 
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base" 
                value={form.userStatus || ''} 
                onChange={e => setForm(f => ({ ...f, userStatus: e.target.value }))}
              >
                <option value="">Select Status</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
                <option value="PENDING_APPROVAL">PENDING APPROVAL</option>
                <option value="SUSPENDED">SUSPENDED</option>
                <option value="BANNED">BANNED</option>
                <option value="REJECTED">REJECTED</option>
                <option value="APPROVED">APPROVED</option>
              </select>
            </div>
          </div>
          </form>
        </div>
        <div className="flex-shrink-0 px-6 py-4 border-t border-gray-200 bg-gray-50">
          {/* Form Action Buttons - Design System Pattern */}
          <div className="flex flex-row gap-2 sm:gap-3 mt-4">
            {/* Save Button - Green */}
            <button 
              type="submit" 
              form="edit-user-form"
              disabled={loading}
              className="flex-1 sm:flex-1 flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-0 sm:gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
              title={loading ? 'Saving...' : 'Save Changes'}
              aria-label={loading ? 'Saving...' : 'Save Changes'}
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
                {loading ? (
                  <svg className="animate-spin w-6 h-6 text-green-600" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                ) : (
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>
              <span className="font-semibold text-green-700 hidden sm:inline">{loading ? 'Saving...' : 'Save'}</span>
            </button>

            {/* Cancel Button - Red */}
            <button 
              type="button" 
              onClick={onClose}
              className="flex-1 sm:flex-1 flex-shrink-0 h-14 rounded-xl bg-red-100 hover:bg-red-200 flex items-center justify-center gap-0 sm:gap-3 transition-all duration-300 hover:scale-105"
              title="Cancel"
              aria-label="Cancel"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-red-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <span className="font-semibold text-red-700 hidden sm:inline">Cancel</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

type PendingUserAction =
  | { kind: 'approve' | 'reject' | 'delete'; user: UserProfileDTO }
  | { kind: 'edit'; user: UserProfileDTO; updated: Partial<UserProfileDTO> };

const EDIT_FIELD_LABELS: Partial<Record<keyof UserProfileDTO, string>> = {
  firstName: 'First Name',
  lastName: 'Last Name',
  email: 'Email',
  phone: 'Phone',
  addressLine1: 'Address Line 1',
  addressLine2: 'Address Line 2',
  city: 'City',
  state: 'State',
  zipCode: 'Zip Code',
  country: 'Country',
  familyName: 'Family Name',
  cityTown: 'City/Town',
  district: 'District',
  educationalInstitution: 'Educational Institution',
  profileImageUrl: 'Profile Image URL',
  notes: 'Notes',
  userRole: 'Primary role',
  userStatus: 'Status',
};

function changedEditFields(user: UserProfileDTO, updated: Partial<UserProfileDTO>) {
  const changes = (Object.keys(EDIT_FIELD_LABELS) as (keyof UserProfileDTO)[])
    .filter((key) => key in updated && String(updated[key] ?? '') !== String(user[key] ?? ''))
    .map((key) => ({
      label: EDIT_FIELD_LABELS[key] as string,
      from: String(user[key] ?? '') || '(empty)',
      to: String(updated[key] ?? '') || '(empty)',
    }));
  if (updated.userRoles) {
    const before = rolesOfProfile(user);
    const after = updated.userRoles;
    const same = before.length === after.length && before.every((role) => after.includes(role));
    if (!same) {
      changes.push({ label: 'Roles', from: before.join(', ') || '(none)', to: after.join(', ') || '(none)' });
    }
  }
  return changes;
}

const CONFIRM_STYLES = {
  approve: { title: 'Approve this user?', button: 'Approve', tone: 'bg-green-100 hover:bg-green-200 text-green-800' },
  reject: { title: 'Reject this user?', button: 'Reject', tone: 'bg-red-100 hover:bg-red-200 text-red-800' },
  delete: { title: 'Delete this user permanently?', button: 'Delete permanently', tone: 'bg-red-600 hover:bg-red-700 text-white' },
  edit: { title: 'Save these changes?', button: 'Save changes', tone: 'bg-green-100 hover:bg-green-200 text-green-800' },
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
  const changes = action.kind === 'edit' ? changedEditFields(user, action.updated) : [];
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
        {action.kind === 'edit' && (
          changes.length === 0 ? (
            <p className="text-sm text-gray-700">Nothing has changed.</p>
          ) : (
            <ul className="text-sm text-gray-700 space-y-1 max-h-60 overflow-y-auto">
              {changes.map((change) => (
                <li key={change.label}>
                  <span className="font-semibold">{change.label}:</span>{' '}
                  <span className="line-through text-gray-500">{change.from}</span> → <span className="font-medium">{change.to}</span>
                </li>
              ))}
            </ul>
          )
        )}
        <div className="flex gap-3 mt-6">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="flex-1 h-12 rounded-xl bg-gray-200 hover:bg-gray-300 text-gray-800 font-semibold transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy || (action.kind === 'edit' && changes.length === 0)}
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
  const [editUser, setEditUser] = useState<UserProfileDTO | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkMessage, setBulkMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [page, setPage] = useState(1); // 1-indexed for UI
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

  async function handleEditSave(updated: Partial<UserProfileDTO>) {
    if (!editUser?.id) return;
    const nextRoles = rolesOfProfile({ userRole: updated.userRole ?? editUser.userRole, userRoles: updated.userRoles });
    const currentRoles = rolesOfProfile(editUser);
    if (!isPlatformSuperAdmin) {
      if (nextRoles.some(isSuperAdminRole) && !currentRoles.some(isSuperAdminRole)) {
        setBulkMessage('Only a Super Admin can promote a user to SUPER_ADMIN.');
        setTimeout(() => setBulkMessage(null), 4000);
        return;
      }
      if (currentRoles.some(isSuperAdminRole)) {
        setBulkMessage('Only a Super Admin can change a SUPER_ADMIN user.');
        setTimeout(() => setBulkMessage(null), 4000);
        return;
      }
    }
    setEditLoading(true);
    try {
      const res = await patchUserProfileServer(editUser.id, { ...editUser, ...updated }, editUser.tenantId || tenantId);
      if (res && !res.error) {
        setUsers(users => users.map(u => u.id === editUser.id ? { ...u, ...updated } : u));
        setEditUser(null);
      }
    } catch (err: any) {
      setBulkMessage(err?.message || 'Failed to update user');
      setTimeout(() => setBulkMessage(null), 4000);
    } finally {
      setEditLoading(false);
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
    else if ('updated' in action) await handleEditSave(action.updated);
    setPendingAction(null);
  }

  const pendingActionBusy =
    pendingAction != null &&
    (approvingId === pendingAction.user.id ||
      rejectingId === pendingAction.user.id ||
      deletingId === pendingAction.user.id ||
      (pendingAction.kind === 'edit' && editLoading));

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8" style={{ paddingTop: '120px' }}>
      <AdminNavigation
        contextLine={
          listingAllTenants
            ? 'User profiles across all tenants — roles, approval status, and contact details.'
            : 'User profiles for this tenant — roles, approval status, and contact details.'
        }
      />
      {/* Page Header */}
      <div className="mb-4 sm:mb-6 md:mb-8">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-2">
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-gray-900 text-center sm:text-left">
            Manage Users
          </h1>
          <ManageUsageAdminGuidance showHelp showBanner={false} className="flex justify-center sm:justify-end" />
        </div>
        <p className="text-xs sm:text-sm text-gray-600 text-center sm:text-left mb-3">
          Manage user profiles, roles, and statuses for your organization
        </p>
        <ManageUsageAdminGuidance showHelp={false} showBanner />
      </div>
        <div className="flex items-center gap-2">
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
        {listingAllTenants && (
          <p className="mt-2 mb-4 text-sm text-gray-600">
            Showing users from all tenants. Search by name, email, or phone across every tenant, or pick a Tenant ID to
            narrow the list. Bulk upload needs a Tenant ID.
          </p>
        )}

      {/* Filter and Action Controls */}
      <div className="bg-white shadow-md rounded-lg p-4 sm:p-6 mb-6">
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
        {bulkMessage && <p className="mt-2 text-sm text-center text-red-600">{bulkMessage}</p>}
      </div>

      {/* Users Table */}
      <div className="bg-white shadow-md rounded-lg overflow-hidden">
        {/* Rainbow Gradient Scrollbar CSS */}
        <style dangerouslySetInnerHTML={{
          __html: `
            .table-scroll-container {
              overflow-x: scroll !important;
              overflow-y: visible !important;
              scrollbar-width: thin !important;
              scrollbar-color: #EC4899 #FCE7F3 !important; /* Pink thumb, pink track (Firefox) */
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

            /* Flexbox spacer for right-side centering */
            .table-scroll-container::after {
              content: '';
              display: block;
              width: 100vw; /* Full viewport width of scrollable space */
              height: 1px;
              flex-shrink: 0;
            }

            .table-scroll-container {
              display: flex !important;
            }
          `
        }} />

        {/* Outer wrapper with gradient border */}
        <div className="rounded-lg shadow w-full overflow-hidden" style={{
          background: 'linear-gradient(to right, #3B82F6, #8B5CF6, #EC4899, #F97316)',
          padding: '4px'
        }}>
          {/* Inner scroll container with gradient background */}
          <div
            className="w-full table-scroll-container"
            style={{
              overflowX: 'scroll',
              overflowY: 'visible',
              WebkitOverflowScrolling: 'touch',
              maxWidth: '100%',
              display: 'flex',
              position: 'relative',
              width: '100%',
              minHeight: '1px',
              scrollbarGutter: 'stable',
              background: 'linear-gradient(to right, #3B82F6, #8B5CF6, #EC4899, #F97316)',
              borderRadius: '8px',
              padding: '20px'
            }}
          >
            {/* Table with semi-transparent white background */}
            <table
              className="divide-y divide-gray-300 dark:divide-gray-600 border border-gray-300 dark:border-gray-600"
              style={{
                width: 'max-content',
                minWidth: 'fit-content', /* Responsive: fits content naturally */
                flexShrink: 0,
                background: 'rgba(255, 255, 255, 0.95)', /* Semi-transparent white */
                borderRadius: '8px',
                overflow: 'hidden'
              }}
            >
              <thead className="bg-gray-50">
                <tr>
                  <th scope="col" className="px-8 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-r border-gray-300">Name</th>
                  <th scope="col" className="px-8 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-r border-gray-300">Contact</th>
                  <th scope="col" className="px-8 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-r border-gray-300">Environment</th>
                  {listingAllTenants && (
                    <th scope="col" className="px-8 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-r border-gray-300">Tenant ID</th>
                  )}
                  <th scope="col" className="px-8 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-r border-gray-300">Role</th>
                  <th scope="col" className="px-8 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-r border-gray-300">Status</th>
                  <th scope="col" className="px-8 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-r border-gray-300">Joined</th>
                  <th scope="col" className="px-8 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-gray-300">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-300">
              {loading && Array.from({ length: pageSize }).map((_, i) => (
                <tr key={`skel-${i}`} className={`${i % 2 === 0 ? 'bg-white' : 'bg-blue-50'} border-b border-gray-300`}>
                  <td className="px-8 py-4 whitespace-nowrap border-r border-gray-200"><div className="h-4 bg-gray-200 rounded w-3/4 animate-pulse"></div></td>
                  <td className="px-8 py-4 whitespace-nowrap border-r border-gray-200"><div className="h-4 bg-gray-200 rounded w-full animate-pulse"></div></td>
                  <td className="px-8 py-4 whitespace-nowrap border-r border-gray-200"><div className="h-6 bg-gray-200 rounded-full w-24 animate-pulse"></div></td>
                  {listingAllTenants && (
                    <td className="px-8 py-4 whitespace-nowrap border-r border-gray-200"><div className="h-4 bg-gray-200 rounded w-24 animate-pulse"></div></td>
                  )}
                  <td className="px-8 py-4 whitespace-nowrap border-r border-gray-200"><div className="h-6 bg-gray-200 rounded-full w-20 animate-pulse"></div></td>
                  <td className="px-8 py-4 whitespace-nowrap border-r border-gray-200"><div className="h-6 bg-gray-200 rounded-full w-20 animate-pulse"></div></td>
                  <td className="px-8 py-4 whitespace-nowrap border-r border-gray-200"><div className="h-4 bg-gray-200 rounded w-24 animate-pulse"></div></td>
                  <td className="px-8 py-4 whitespace-nowrap text-right">
                    <div className="flex justify-end items-center gap-2">
                      <div className="h-8 w-8 bg-gray-200 rounded-full animate-pulse"></div>
                      <div className="h-8 w-8 bg-gray-200 rounded-full animate-pulse"></div>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && users.map((user, index) => (
                <tr key={user.id} className={`${index % 2 === 0 ? 'bg-white' : 'bg-blue-50'} hover:bg-yellow-100 transition-colors border-b border-gray-300`}>
                  <td className="px-8 py-4 whitespace-nowrap border-r border-gray-200" onMouseEnter={(e) => handleMouseEnter(user, e)} onMouseLeave={handleMouseLeave}>
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10">
                        <img className="h-10 w-10 rounded-full object-cover" src={user.profileImageUrl || `https://ui-avatars.com/api/?name=${user.firstName}+${user.lastName}&background=random`} alt={`${user.firstName} ${user.lastName}`} />
                      </div>
                      <div className="ml-4">
                        <div className="text-xs font-medium text-gray-900">{user.firstName} {user.lastName}</div>
                        <div className="text-xs text-gray-500">{user.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-8 py-4 whitespace-nowrap border-r border-gray-200" onMouseEnter={(e) => handleMouseEnter(user, e)} onMouseLeave={handleMouseLeave}>
                    <div className="text-xs text-gray-900">{user.phone}</div>
                  </td>
                  <td className="px-8 py-4 whitespace-nowrap border-r border-gray-200">{renderEnvironmentBadge(user.clerkEnvironment)}</td>
                  {listingAllTenants && (
                    <td className="px-8 py-4 whitespace-nowrap text-xs text-gray-700 border-r border-gray-200">{user.tenantId || 'N/A'}</td>
                  )}
                  <td className="px-8 py-4 whitespace-nowrap border-r border-gray-200">
                    <div className="flex flex-wrap gap-1">
                      {(rolesOfProfile(user).length > 0 ? rolesOfProfile(user) : [user.userRole]).map((r, i) => (
                        <span key={`${r}-${i}`}>{renderRoleBadge(r)}</span>
                      ))}
                    </div>
                  </td>
                  <td className="px-8 py-4 whitespace-nowrap border-r border-gray-200">{renderStatusBadge(user.userStatus)}</td>
                  <td className="px-8 py-4 whitespace-nowrap text-xs text-gray-500 border-r border-gray-200">
                    {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}
                  </td>
                  <td className="px-8 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => setEditUser(user)}
                        disabled={editLoading && editUser?.id === user.id}
                        className="flex-shrink-0 w-14 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center transition-all duration-300 hover:scale-110 disabled:opacity-50"
                        aria-label="Edit User"
                        title="Edit User"
                      >
                        <svg className="w-10 h-10 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>

                      <button
                        onClick={() => setPendingAction({ kind: 'approve', user })}
                        disabled={approvingId === user.id || user.userStatus === 'ACTIVE' || user.userStatus === 'APPROVED'}
                        className="flex-shrink-0 w-14 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center transition-all duration-300 hover:scale-110 disabled:opacity-50 disabled:cursor-not-allowed"
                        aria-label="Approve User"
                        title="Approve User"
                      >
                        {approvingId === user.id ? (
                          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-green-600"></div>
                        ) : (
                          <svg className="w-10 h-10 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>
                      <button
                        onClick={() => setPendingAction({ kind: 'reject', user })}
                        disabled={rejectingId === user.id || user.userStatus === 'REJECTED'}
                        className="flex-shrink-0 w-14 h-14 rounded-xl bg-red-100 hover:bg-red-200 flex items-center justify-center transition-all duration-300 hover:scale-110 disabled:opacity-50 disabled:cursor-not-allowed"
                        aria-label="Reject User"
                        title="Reject User"
                      >
                        {rejectingId === user.id ? (
                          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-red-600"></div>
                        ) : (
                          <svg className="w-10 h-10 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        )}
                      </button>
                      <button
                        onClick={() => setPendingAction({ kind: 'delete', user })}
                        disabled={deletingId === user.id || (!isPlatformSuperAdmin && isSuperAdminRole(user.userRole))}
                        className="flex-shrink-0 w-14 h-14 rounded-xl bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-all duration-300 hover:scale-110 disabled:opacity-50 disabled:cursor-not-allowed"
                        aria-label="Delete User"
                        title="Delete User"
                      >
                        {deletingId === user.id ? (
                          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-gray-600"></div>
                        ) : (
                          <svg className="w-9 h-9 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
        {/* Pagination Controls - Always visible, matching admin page style */}
        <div className="mt-8">
          <div className="flex justify-between items-center">
            {/* Previous Button */}
            <button
              onClick={handlePrevPage}
              disabled={page <= 1 || loading}
              className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md"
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
            <div className="px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
              <span className="text-sm font-bold text-blue-700">
                Page <span className="text-blue-600">{page}</span> of <span className="text-blue-600">{totalPages}</span>
              </span>
            </div>

            {/* Next Button */}
            <button
              onClick={handleNextPage}
              disabled={page >= totalPages || loading}
              className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md"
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
      </div>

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

      {editUser && (
        <EditUserModal
          user={editUser}
          open={!!editUser}
          onClose={() => setEditUser(null)}
          onSave={(updated) => setPendingAction({ kind: 'edit', user: editUser, updated })}
          loading={editLoading}
          roleOptions={roleOptions}
          isPlatformSuperAdmin={isPlatformSuperAdmin}
        />
      )}

      {pendingAction && (
        <ConfirmUserActionDialog
          action={pendingAction}
          busy={pendingActionBusy}
          onConfirm={() => void runPendingAction()}
          onCancel={() => setPendingAction(null)}
        />
      )}
    </div>
  );
}
