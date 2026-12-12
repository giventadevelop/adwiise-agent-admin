'use client';

import { useState } from 'react';
import type { EventCompetitionRegistrationDTO } from '@/types';
import { formatCurrency } from '@/lib/formatCurrency';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import CompetitionPaginationFooter, {
  COMPETITION_LIST_PAGE_SIZE,
} from '@/components/admin/competitions/CompetitionPaginationFooter';

interface Props {
  registrations: EventCompetitionRegistrationDTO[];
}

function isFreeRegistration(reg: EventCompetitionRegistrationDTO): boolean {
  return !(Number(reg.feeAmount) > 0);
}

function statusLabel(reg: EventCompetitionRegistrationDTO): string {
  if (isFreeRegistration(reg)) {
    if (
      reg.registrationStatus === 'PENDING_PAYMENT' ||
      reg.registrationStatus === 'CONFIRMED' ||
      reg.registrationStatus?.includes('PAYMENT')
    ) {
      return 'Registered';
    }
    return reg.registrationStatus || 'Registered';
  }
  if (reg.registrationStatus === 'PENDING_PAYMENT') return 'Pending payment';
  if (reg.registrationStatus === 'CONFIRMED') return 'Confirmed';
  return reg.registrationStatus || '—';
}

export default function CompetitionRegistrationAdminTable({ registrations }: Props) {
  const [page, setPage] = useState(0);
  const pageSize = COMPETITION_LIST_PAGE_SIZE;

  const participantLabel = (r: EventCompetitionRegistrationDTO) => {
    const p = r.participantProfile;
    if (!p) return '—';
    const name =
      p.displayName?.trim() ||
      `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim();
    return name || '—';
  };

  const sorted = [...registrations].sort((a, b) => {
    const compA = a.competition?.name ?? '';
    const compB = b.competition?.name ?? '';
    if (compA !== compB) return compA.localeCompare(compB);
    return (a.createdAt ?? '').localeCompare(b.createdAt ?? '');
  });
  const totalCount = sorted.length;
  const paged = sorted.slice(page * pageSize, (page + 1) * pageSize);

  const exportCsv = () => {
    const headers = ['Competition', 'Participant', 'Team Name', 'Status', 'Fee', 'Category', 'Created', 'ID'];
    const rows = sorted.map((r) => [
      r.competition?.name ?? '',
      participantLabel(r) === '—' ? '' : participantLabel(r),
      r.teamDisplayName || r.teamName || '',
      statusLabel(r),
      r.feeAmount,
      r.effectiveCategory ?? '',
      r.createdAt ?? '',
      r.id,
    ]);
    const csv = [headers, ...rows].map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'competition-registrations.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden">
      <div className="p-4 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 border-b">
        <h3 className="font-semibold">Registrations ({registrations.length})</h3>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex min-h-[44px] items-center justify-center px-4 py-2 bg-blue-100 text-blue-700 rounded-lg text-sm font-semibold hover:bg-blue-200"
          title="Export CSV"
          aria-label="Export CSV"
        >
          Export CSV
        </button>
      </div>

      {totalCount === 0 ? (
        <div className="md:hidden px-4 py-8 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
            <span className="text-sm font-medium text-orange-700">No registrations</span>
          </div>
        </div>
      ) : (
        <AdminMobileCardList className="p-4">
          {paged.map((r) => (
            <article key={r.id} className="rounded-xl border-2 border-teal-200 bg-white shadow-sm p-4">
              <h4 className="text-base font-bold text-gray-900 break-words mb-2">
                {r.competition?.name ?? '—'}
              </h4>
              <dl className="grid grid-cols-1 gap-2 text-sm">
                <div>
                  <dt className="text-gray-500">Participant</dt>
                  <dd className="text-gray-900">{participantLabel(r)}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Team</dt>
                  <dd className="text-gray-900">{r.teamDisplayName || r.teamName || '—'}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Status</dt>
                  <dd className="text-gray-900">{statusLabel(r)}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Fee</dt>
                  <dd className="font-semibold text-blue-700">{formatCurrency(Number(r.feeAmount) || 0)}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Created</dt>
                  <dd className="text-gray-900">{r.createdAt ? new Date(r.createdAt).toLocaleString() : '—'}</dd>
                </div>
              </dl>
            </article>
          ))}
        </AdminMobileCardList>
      )}

      <div className="hidden md:block overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-blue-600 text-white">
            <tr>
              <th className="px-4 py-3 text-left">Competition</th>
              <th className="px-4 py-3 text-left">Participant</th>
              <th className="px-4 py-3 text-left">Team</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Fee</th>
              <th className="px-4 py-3 text-left">Created</th>
            </tr>
          </thead>
          <tbody>
            {totalCount === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                  No registrations.
                </td>
              </tr>
            ) : (
              paged.map((r) => (
                <tr key={r.id} className="border-b border-gray-100">
                  <td className="px-4 py-3">{r.competition?.name ?? '—'}</td>
                  <td className="px-4 py-3">{participantLabel(r)}</td>
                  <td className="px-4 py-3">{r.teamDisplayName || r.teamName || '—'}</td>
                  <td className="px-4 py-3">{statusLabel(r)}</td>
                  <td className="px-4 py-3">{formatCurrency(Number(r.feeAmount) || 0)}</td>
                  <td className="px-4 py-3">{r.createdAt ? new Date(r.createdAt).toLocaleString() : '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="px-4 pb-4">
        <CompetitionPaginationFooter
          page={page}
          pageSize={pageSize}
          totalCount={totalCount}
          itemLabel="registrations"
          onPrev={() => setPage((p) => Math.max(0, p - 1))}
          onNext={() => setPage((p) => p + 1)}
          emptyHint="No registrations"
        />
      </div>
    </div>
  );
}
