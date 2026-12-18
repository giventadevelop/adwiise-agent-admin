'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminLabeledIconButton, { AdminFormActionBar } from '@/components/admin/AdminLabeledIconButton';
import AdminPageHero from '@/components/admin/AdminPageHero';
import {
  ADMIN_VIEW_TONES,
  AdminViewSectionCard,
  type AdminViewToneName,
} from '@/components/admin/AdminViewSectionCard';
import {
  deleteSchoolRecordServer,
  fetchSchoolRecordsServer,
  saveSchoolRecordServer,
} from './ApiServerActions';
import type { SchoolRecord } from '@/types/school';

type FieldKind = 'text' | 'textarea' | 'number' | 'select' | 'checkbox' | 'date' | 'money';

type FieldDef = {
  name: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  options?: { value: string; label: string }[];
};

type TabDef = {
  key: string;
  label: string;
  resource: string;
  sort: string;
  titleField: string;
  groupBy?: string[];
  fields: FieldDef[];
  blank: SchoolRecord;
};

const STAFF_CATEGORY = [
  { value: 'ADMINISTRATION', label: 'Administration' },
  { value: 'TEACHING', label: 'Teaching' },
  { value: 'SUPPORTING', label: 'Supporting' },
];

const STAFF_STAGE = [
  { value: 'ALL', label: 'All stages' },
  { value: 'KG', label: 'KG' },
  { value: 'LP', label: 'LP' },
  { value: 'UP', label: 'UP' },
  { value: 'HS', label: 'HS' },
  { value: 'HSS', label: 'HSS' },
];

const TABS: TabDef[] = [
  {
    key: 'staff',
    label: 'Staff',
    resource: 'school-staff-members',
    sort: 'priorityOrder,asc',
    titleField: 'firstName',
    groupBy: ['staffCategory', 'stage'],
    blank: { staffCategory: 'TEACHING', stage: 'ALL', isActive: true, priorityOrder: 0 },
    fields: [
      { name: 'staffCategory', label: 'Category', kind: 'select', required: true, options: STAFF_CATEGORY },
      { name: 'stage', label: 'Stage', kind: 'select', required: true, options: STAFF_STAGE },
      { name: 'firstName', label: 'First name', kind: 'text', required: true },
      { name: 'lastName', label: 'Last name', kind: 'text', required: true },
      { name: 'designation', label: 'Designation', kind: 'text' },
      { name: 'qualification', label: 'Qualification', kind: 'text' },
      { name: 'subjectName', label: 'Subject', kind: 'text' },
      { name: 'classTeacherOf', label: 'Class teacher of', kind: 'text' },
      { name: 'departmentId', label: 'Department id', kind: 'number' },
      { name: 'email', label: 'Email', kind: 'text' },
      { name: 'phone', label: 'Phone', kind: 'text' },
      { name: 'profileImageUrl', label: 'Profile image URL', kind: 'text' },
      { name: 'bio', label: 'Bio', kind: 'textarea' },
      { name: 'priorityOrder', label: 'Priority order', kind: 'number' },
      { name: 'isActive', label: 'Active', kind: 'checkbox' },
    ],
  },
  {
    key: 'departments',
    label: 'Departments',
    resource: 'school-departments',
    sort: 'sortOrder,asc',
    titleField: 'name',
    blank: { isActive: true, sortOrder: 0 },
    fields: [
      { name: 'name', label: 'Name', kind: 'text', required: true },
      { name: 'slug', label: 'Slug', kind: 'text', required: true },
      { name: 'summary', label: 'Summary', kind: 'textarea' },
      { name: 'body', label: 'Body', kind: 'textarea' },
      { name: 'imageUrl', label: 'Image URL', kind: 'text' },
      { name: 'headStaffId', label: 'Head staff id', kind: 'number' },
      { name: 'sortOrder', label: 'Sort order', kind: 'number' },
      { name: 'isActive', label: 'Active', kind: 'checkbox' },
    ],
  },
  {
    key: 'facilities',
    label: 'Facilities',
    resource: 'school-facilities',
    sort: 'sortOrder,asc',
    titleField: 'name',
    blank: { isActive: true, sortOrder: 0 },
    fields: [
      { name: 'name', label: 'Name', kind: 'text', required: true },
      { name: 'slug', label: 'Slug', kind: 'text', required: true },
      { name: 'summary', label: 'Summary', kind: 'textarea' },
      { name: 'body', label: 'Body', kind: 'textarea' },
      { name: 'imageUrl', label: 'Image URL', kind: 'text' },
      { name: 'sortOrder', label: 'Sort order', kind: 'number' },
      { name: 'isActive', label: 'Active', kind: 'checkbox' },
    ],
  },
  {
    key: 'activities',
    label: 'Activities',
    resource: 'school-activities',
    sort: 'sortOrder,asc',
    titleField: 'name',
    blank: { activityKind: 'CLUB', isActive: true, sortOrder: 0 },
    fields: [
      {
        name: 'activityKind',
        label: 'Kind',
        kind: 'select',
        required: true,
        options: [
          { value: 'CLUB', label: 'Club' },
          { value: 'SPORT', label: 'Sport' },
          { value: 'PROGRAM', label: 'Program' },
        ],
      },
      { name: 'name', label: 'Name', kind: 'text', required: true },
      { name: 'slug', label: 'Slug', kind: 'text', required: true },
      { name: 'summary', label: 'Summary', kind: 'textarea' },
      { name: 'body', label: 'Body', kind: 'textarea' },
      { name: 'imageUrl', label: 'Image URL', kind: 'text' },
      { name: 'sortOrder', label: 'Sort order', kind: 'number' },
      { name: 'isActive', label: 'Active', kind: 'checkbox' },
    ],
  },
  {
    key: 'pages',
    label: 'Pages',
    resource: 'school-pages',
    sort: 'sortOrder,asc',
    titleField: 'title',
    blank: { isActive: true, sortOrder: 0, slug: 'principals-message' },
    fields: [
      { name: 'title', label: 'Title', kind: 'text', required: true },
      { name: 'slug', label: 'Slug', kind: 'text', required: true },
      { name: 'summary', label: 'Summary', kind: 'textarea' },
      { name: 'body', label: 'Body', kind: 'textarea' },
      { name: 'imageUrl', label: 'Image URL', kind: 'text' },
      { name: 'sortOrder', label: 'Sort order', kind: 'number' },
      { name: 'isActive', label: 'Active', kind: 'checkbox' },
    ],
  },
  {
    key: 'highlights',
    label: 'Highlights',
    resource: 'school-highlights',
    sort: 'sortOrder,asc',
    titleField: 'personName',
    blank: { isActive: true, sortOrder: 0 },
    fields: [
      { name: 'personName', label: 'Person name', kind: 'text', required: true },
      { name: 'subtitle', label: 'Subtitle', kind: 'text' },
      { name: 'academicYear', label: 'Academic year', kind: 'text' },
      { name: 'imageUrl', label: 'Image URL', kind: 'text' },
      { name: 'sortOrder', label: 'Sort order', kind: 'number' },
      { name: 'isActive', label: 'Active', kind: 'checkbox' },
    ],
  },
  {
    key: 'fees',
    label: 'Fee invoices',
    resource: 'school-fee-invoices',
    sort: 'id,desc',
    titleField: 'title',
    blank: { feeKind: 'TUITION', status: 'DRAFT', currency: 'INR', amountDue: 0 },
    fields: [
      { name: 'title', label: 'Title', kind: 'text', required: true },
      { name: 'academicYear', label: 'Academic year', kind: 'text' },
      {
        name: 'feeKind',
        label: 'Fee kind',
        kind: 'select',
        required: true,
        options: [
          { value: 'ADMISSION', label: 'Admission' },
          { value: 'TUITION', label: 'Tuition' },
          { value: 'TRANSPORT', label: 'Transport' },
          { value: 'OTHER', label: 'Other' },
        ],
      },
      { name: 'studentName', label: 'Student name', kind: 'text' },
      { name: 'classLabel', label: 'Class', kind: 'text' },
      { name: 'payerName', label: 'Payer name', kind: 'text' },
      { name: 'payerEmail', label: 'Payer email', kind: 'text' },
      { name: 'payerPhone', label: 'Payer phone', kind: 'text' },
      { name: 'amountDue', label: 'Amount due', kind: 'money', required: true },
      { name: 'currency', label: 'Currency', kind: 'text', required: true },
      { name: 'dueDate', label: 'Due date', kind: 'date' },
      {
        name: 'status',
        label: 'Status',
        kind: 'select',
        required: true,
        options: [
          { value: 'DRAFT', label: 'Draft' },
          { value: 'OPEN', label: 'Open' },
          { value: 'PAID', label: 'Paid' },
          { value: 'VOID', label: 'Void' },
        ],
      },
    ],
  },
];

const PAGE_SIZE = 20;

const TAB_TONE: Record<string, AdminViewToneName> = {
  staff: 'indigo',
  departments: 'teal',
  facilities: 'sky',
  activities: 'emerald',
  pages: 'violet',
  highlights: 'amber',
  fees: 'rose',
};

const TAB_BUTTON_STYLE: Record<string, { active: string; inactive: string }> = {
  staff: {
    active: 'bg-indigo-600 text-white border-indigo-700 ring-2 ring-indigo-300',
    inactive: 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-200',
  },
  departments: {
    active: 'bg-teal-600 text-white border-teal-700 ring-2 ring-teal-300',
    inactive: 'bg-teal-50 hover:bg-teal-100 text-teal-800 border-teal-200',
  },
  facilities: {
    active: 'bg-sky-600 text-white border-sky-700 ring-2 ring-sky-300',
    inactive: 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-200',
  },
  activities: {
    active: 'bg-emerald-600 text-white border-emerald-700 ring-2 ring-emerald-300',
    inactive: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  pages: {
    active: 'bg-violet-600 text-white border-violet-700 ring-2 ring-violet-300',
    inactive: 'bg-violet-50 hover:bg-violet-100 text-violet-800 border-violet-200',
  },
  highlights: {
    active: 'bg-amber-600 text-white border-amber-700 ring-2 ring-amber-300',
    inactive: 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200',
  },
  fees: {
    active: 'bg-rose-600 text-white border-rose-700 ring-2 ring-rose-300',
    inactive: 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200',
  },
};

function formatMoney(amount: number, currency = 'INR') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function rowTitle(row: SchoolRecord, tab: TabDef): string {
  const record = row as Record<string, unknown>;
  if (tab.key === 'staff') {
    return `${record.firstName || ''} ${record.lastName || ''}`.trim() || 'Staff member';
  }
  const value = record[tab.titleField];
  return typeof value === 'string' && value.trim() ? value : `#${record.id ?? ''}`;
}

export default function SchoolAdminClient() {
  const [tabKey, setTabKey] = useState(TABS[0].key);
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<SchoolRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<SchoolRecord | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [moneyDisplay, setMoneyDisplay] = useState('');

  const tab = TABS.find((item) => item.key === tabKey) || TABS[0];
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchSchoolRecordsServer(tab.resource, page, PAGE_SIZE, tab.sort);
      setRows(result.rows);
      setTotalCount(result.totalCount);
    } catch (err) {
      setRows([]);
      setTotalCount(0);
      setError(err instanceof Error ? err.message : 'Could not load records');
    } finally {
      setLoading(false);
    }
  }, [page, tab.resource, tab.sort]);

  useEffect(() => {
    void load();
  }, [load]);

  const grouped = useMemo(() => {
    if (!tab.groupBy) return [{ label: '', rows }];
    const buckets = new Map<string, SchoolRecord[]>();
    for (const row of rows) {
      const record = row as Record<string, unknown>;
      const label = tab.groupBy.map((key) => String(record[key] || 'ALL')).join(' / ');
      const list = buckets.get(label) || [];
      list.push(row);
      buckets.set(label, list);
    }
    return Array.from(buckets.entries()).map(([label, groupRows]) => ({ label, rows: groupRows }));
  }, [rows, tab.groupBy]);

  function openNew() {
    setFieldErrors({});
    setEditing({ ...tab.blank });
    const amount = (tab.blank as { amountDue?: number }).amountDue;
    setMoneyDisplay(typeof amount === 'number' ? amount.toFixed(2) : '');
  }

  function openEdit(row: SchoolRecord) {
    setFieldErrors({});
    setEditing({ ...row });
    const amount = (row as { amountDue?: number }).amountDue;
    setMoneyDisplay(typeof amount === 'number' ? amount.toFixed(2) : '');
  }

  function validate(draft: SchoolRecord): Record<string, string> {
    const errors: Record<string, string> = {};
    const record = draft as Record<string, unknown>;
    for (const field of tab.fields) {
      if (!field.required) continue;
      const value = record[field.name];
      if (field.kind === 'money' || field.kind === 'number') {
        if (value === undefined || value === null || value === '' || Number.isNaN(Number(value))) {
          errors[field.name] = `${field.label} is required`;
        }
        continue;
      }
      if (typeof value !== 'string' || value.trim() === '') {
        errors[field.name] = `${field.label} is required`;
      }
    }
    return errors;
  }

  async function onSave() {
    if (!editing) return;
    const errors = validate(editing);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setSaving(true);
    setError('');
    try {
      await saveSchoolRecordServer(tab.resource, editing);
      setEditing(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(row: SchoolRecord) {
    if (!row.id) return;
    if (!window.confirm('Delete this record?')) return;
    setError('');
    try {
      await deleteSchoolRecordServer(tab.resource, row.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  function updateField(name: string, value: unknown) {
    setEditing((current) => (current ? { ...current, [name]: value } : current));
    setFieldErrors((current) => {
      if (!current[name]) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
  }

  const activeToneName: AdminViewToneName = TAB_TONE[tab.key] ?? 'teal';
  const activeTone = ADMIN_VIEW_TONES[activeToneName];
  const singularLabel = tab.label.replace(/s$/, '');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <AdminBreadcrumb
        accent="indigo-violet"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'School site', tone: 'violet' },
        ]}
      />

      <AdminPageHero
        tone="indigo-teal"
        className="mb-0"
        badges={[
          { label: 'School management', tone: 'indigo', uppercase: true },
          { label: tab.label, tone: activeToneName },
          { label: `${totalCount} record${totalCount === 1 ? '' : 's'}`, tone: 'emerald' },
        ]}
        title="School site"
        description="Staff, departments, facilities, activities, pages, merit highlights, and fee invoices for a school tenant. Lower priority or sort numbers appear first."
        actions={
          <>
            <AdminBackButton href="/admin" label="Back to Admin" />
            <AdminLabeledIconButton label={`Add ${singularLabel}`} intent="create" onClick={openNew} />
          </>
        }
      />

      <AdminViewSectionCard
        title="Content sections"
        subtitle="Switch between school site collections"
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
          </svg>
        }
      >
        <div className="flex flex-wrap gap-2.5">
          {TABS.map((item) => {
            const isActive = item.key === tab.key;
            const style = TAB_BUTTON_STYLE[item.key] ?? TAB_BUTTON_STYLE.staff;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  setTabKey(item.key);
                  setPage(0);
                  setEditing(null);
                }}
                className={`px-4 py-2.5 rounded-xl border-2 text-sm font-semibold shadow-sm transition-all duration-200 hover:scale-105 cursor-pointer ${
                  isActive ? style.active : style.inactive
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </AdminViewSectionCard>

      <AdminViewSectionCard
        title={tab.label}
        subtitle={loading ? 'Loading records…' : `${totalCount} total · Page ${page + 1} of ${totalPages}`}
        tone={activeTone}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
        }
      >
        {error && (
          <div className="rounded-xl border-2 border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800">
            {error}
          </div>
        )}
        {loading ? (
          <p className="py-6 text-center text-slate-600 font-medium">Loading…</p>
        ) : (
          <div className="space-y-6">
            {grouped.map((group) => (
              <div key={group.label || 'all'} className="space-y-3">
                {group.label && (
                  <h3 className={`text-sm font-bold uppercase tracking-wide ${activeTone.title}`}>
                    {group.label}
                  </h3>
                )}
                <div className="grid gap-3">
                  {group.rows.map((row) => {
                    const record = row as Record<string, unknown>;
                    const amount = typeof record.amountDue === 'number' ? record.amountDue : null;
                    return (
                      <div
                        key={String(row.id)}
                        className="bg-white border-2 border-slate-200 hover:border-indigo-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-sm transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 break-words">{rowTitle(row, tab)}</p>
                          {amount != null && (
                            <p className="text-sm font-medium text-slate-600 mt-0.5">
                              {formatMoney(amount, String(record.currency || 'INR'))}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2 justify-end flex-shrink-0">
                          <AdminLabeledIconButton
                            label="Edit"
                            intent="edit"
                            size="sm"
                            onClick={() => openEdit(row)}
                          />
                          <AdminLabeledIconButton
                            label="Delete"
                            intent="delete"
                            size="sm"
                            onClick={() => void onDelete(row)}
                          />
                        </div>
                      </div>
                    );
                  })}
                  {group.rows.length === 0 && (
                    <div className="rounded-xl border-2 border-orange-200 bg-orange-50 px-4 py-5 text-center text-sm font-medium text-orange-800">
                      No records on this page.
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="pt-4 border-t border-slate-200">
          <div className="flex justify-between items-center gap-3">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(0, current - 1))}
              disabled={page === 0 || loading}
              className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md"
              title="Previous Page"
              aria-label="Previous Page"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
              </svg>
              <span>Previous</span>
            </button>
            <div className="px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm text-sm font-bold text-blue-700">
              Page <span className="text-blue-600">{page + 1}</span> of <span className="text-blue-600">{totalPages}</span>
            </div>
            <button
              type="button"
              onClick={() => setPage((current) => current + 1)}
              disabled={page >= totalPages - 1 || loading}
              className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md"
              title="Next Page"
              aria-label="Next Page"
            >
              <span>Next</span>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
          <div className="text-center mt-3">
            <div className="inline-flex items-center px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
              <span className="text-sm text-slate-700">
                <span className="font-bold text-blue-600">{totalCount}</span> {tab.label.toLowerCase()} total
              </span>
            </div>
          </div>
        </div>
      </AdminViewSectionCard>
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center overflow-y-auto p-6">
          <form
            className="bg-white rounded-2xl shadow-xl w-full max-w-2xl p-6 space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              void onSave();
            }}
          >
            <h2 className="text-xl font-semibold">{editing.id ? 'Edit' : 'Add'} {tab.label}</h2>
            {tab.fields.map((field) => {
              const record = editing as Record<string, unknown>;
              const value = record[field.name];
              const inputClass = `mt-1 block w-full border rounded-xl px-4 py-3 text-base ${
                fieldErrors[field.name] ? 'border-red-500 focus:border-red-500' : 'border-gray-400 focus:border-blue-500'
              }`;
              return (
                <label key={field.name} className="block text-sm font-medium text-gray-700">
                  {field.label}
                  {field.kind === 'textarea' && (
                    <textarea
                      className={inputClass}
                      rows={4}
                      value={typeof value === 'string' ? value : ''}
                      onChange={(event) => updateField(field.name, event.target.value)}
                    />
                  )}
                  {field.kind === 'select' && (
                    <select className={inputClass} value={typeof value === 'string' ? value : ''} onChange={(event) => updateField(field.name, event.target.value)}>
                      {(field.options || []).map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  )}
                  {field.kind === 'checkbox' && (
                    <input
                      type="checkbox"
                      className="ml-2"
                      checked={value !== false}
                      onChange={(event) => updateField(field.name, event.target.checked)}
                    />
                  )}
                  {(field.kind === 'text' || field.kind === 'date' || field.kind === 'number') && (
                    <input
                      className={inputClass}
                      type={field.kind === 'date' ? 'date' : field.kind === 'number' ? 'number' : 'text'}
                      value={value == null ? '' : String(value)}
                      onChange={(event) => {
                        if (field.kind === 'number') {
                          const next = event.target.value === '' ? null : Number(event.target.value);
                          updateField(field.name, next);
                          return;
                        }
                        updateField(field.name, event.target.value);
                      }}
                    />
                  )}
                  {field.kind === 'money' && (
                    <input
                      className={inputClass}
                      inputMode="decimal"
                      value={moneyDisplay}
                      placeholder="0.00"
                      onChange={(event) => {
                        let next = event.target.value;
                        if (next.startsWith('.')) next = `0${next}`;
                        setMoneyDisplay(next);
                        const numeric = next === '' || next === '.' ? 0 : Number.parseFloat(next);
                        updateField(field.name, Number.isNaN(numeric) ? 0 : numeric);
                      }}
                      onBlur={() => {
                        const numeric = Number.parseFloat(moneyDisplay) || 0;
                        setMoneyDisplay(numeric.toFixed(2));
                        updateField(field.name, numeric);
                      }}
                    />
                  )}
                  {fieldErrors[field.name] && <span className="text-red-500 text-sm mt-1 block">{fieldErrors[field.name]}</span>}
                </label>
              );
            })}
            <AdminFormActionBar
              className="pt-2"
              onCancel={() => setEditing(null)}
              primaryType="submit"
              primaryLabel={saving ? 'Saving…' : 'Save'}
              primaryIntent="save"
              primaryDisabled={saving}
            />
          </form>
        </div>
      )}
    </div>
  );
}
