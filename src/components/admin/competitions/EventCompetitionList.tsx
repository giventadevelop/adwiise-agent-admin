'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { EventCompetitionDTO } from '@/types';
import { formatCurrency } from '@/lib/formatCurrency';
import { deleteCompetitionServer } from '@/app/admin/events/[id]/competitions/ApiServerActions';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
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
import CompetitionPaginationFooter, {
  COMPETITION_LIST_PAGE_SIZE,
} from '@/components/admin/competitions/CompetitionPaginationFooter';

interface Props {
  eventId: string;
  competitions: EventCompetitionDTO[];
}

export default function EventCompetitionList({ eventId, competitions }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [toDelete, setToDelete] = useState<EventCompetitionDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const pageSize = COMPETITION_LIST_PAGE_SIZE;
  const totalCount = competitions.length;
  const paged = competitions.slice(page * pageSize, (page + 1) * pageSize);

  const handleDelete = () => {
    if (!toDelete?.id) return;
    const id = toDelete.id;
    startTransition(async () => {
      try {
        setError(null);
        await deleteCompetitionServer(id, eventId);
        setToDelete(null);
        router.refresh();
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to delete competition');
      }
    });
  };

  const actions = (c: EventCompetitionDTO) => (
    <div className="flex flex-wrap gap-2 justify-end">
      <AdminLabeledIconButton
        label="Edit"
        intent="edit"
        size="sm"
        href={`/admin/events/${eventId}/competitions/${c.id}/edit`}
      />
      <AdminLabeledIconButton
        label="Delete"
        intent="delete"
        size="sm"
        onClick={() => {
          setError(null);
          setToDelete(c);
        }}
      />
    </div>
  );

  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden">
      <div className="p-4 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 border-b">
        <h3 className="font-semibold text-lg">Competition catalog</h3>
        <Link
          href={`/admin/events/${eventId}/competitions/list/new`}
          className="inline-flex min-h-[44px] h-12 sm:h-14 items-center justify-center gap-2 rounded-xl bg-blue-100 hover:bg-blue-200 px-4 sm:px-6 font-semibold text-blue-700 transition-all duration-300 hover:scale-105"
          title="Add competition"
          aria-label="Add competition"
        >
          Add competition
        </Link>
      </div>
      {error && <div className="mx-4 mt-4 p-3 bg-red-50 text-red-700 rounded-lg text-sm">{error}</div>}

      {totalCount === 0 ? (
        <div className="md:hidden px-4 py-8 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
            <span className="text-sm font-medium text-orange-700">No competitions yet</span>
          </div>
        </div>
      ) : (
        <AdminMobileCardList className="p-4">
          {paged.map((c) => (
            <article key={c.id} className="rounded-xl border-2 border-violet-200 bg-white shadow-sm p-4">
              <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                <h4 className="text-base font-bold text-gray-900 break-words">{c.name}</h4>
                <span
                  className={`inline-flex px-2 py-1 rounded-full text-xs font-semibold shrink-0 ${
                    c.isActive ? 'bg-green-100 text-green-800' : 'bg-orange-100 text-orange-800'
                  }`}
                >
                  {c.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              <dl className="grid grid-cols-1 gap-2 text-sm mb-4">
                <div>
                  <dt className="text-gray-500">Type</dt>
                  <dd className="text-gray-900">{c.competitionType}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Audience</dt>
                  <dd className="text-gray-900">{c.eligibleAudience}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Fee</dt>
                  <dd className="font-semibold text-blue-700">{formatCurrency(Number(c.feeAmount) || 0)}</dd>
                </div>
              </dl>
              {actions(c)}
            </article>
          ))}
        </AdminMobileCardList>
      )}

      <div className="hidden md:block overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-blue-600 text-white">
            <tr>
              <th className="px-4 py-3 text-left">Name</th>
              <th className="px-4 py-3 text-left">Type</th>
              <th className="px-4 py-3 text-left">Audience</th>
              <th className="px-4 py-3 text-left">Fee</th>
              <th className="px-4 py-3 text-left">Active</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {totalCount === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                  No competitions yet.
                </td>
              </tr>
            ) : (
              paged.map((c) => (
                <tr key={c.id} className="border-b border-gray-100">
                  <td className="px-4 py-3 font-medium">{c.name}</td>
                  <td className="px-4 py-3">{c.competitionType}</td>
                  <td className="px-4 py-3">{c.eligibleAudience}</td>
                  <td className="px-4 py-3">{formatCurrency(Number(c.feeAmount) || 0)}</td>
                  <td className="px-4 py-3">{c.isActive ? 'Yes' : 'No'}</td>
                  <td className="px-4 py-3">{actions(c)}</td>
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
          itemLabel="competitions"
          onPrev={() => setPage((p) => Math.max(0, p - 1))}
          onNext={() => setPage((p) => p + 1)}
          emptyHint="No competitions yet"
        />
      </div>

      <AlertDialog open={!!toDelete} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete competition</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &quot;{toDelete?.name}&quot;? This action cannot be undone.
              {error ? <span className="block mt-2 text-red-600">{error}</span> : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-row gap-3 sm:gap-4">
            <AlertDialogCancel
              disabled={isPending}
              className="flex-1 flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700">Cancel</span>
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={isPending}
              className="flex-1 flex-shrink-0 h-14 rounded-xl bg-red-100 hover:bg-red-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-red-200 flex items-center justify-center">
                {isPending ? (
                  <svg className="animate-spin w-6 h-6 text-red-600" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                ) : (
                  <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                )}
              </div>
              <span className="font-semibold text-red-700">{isPending ? 'Deleting...' : 'Delete'}</span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
