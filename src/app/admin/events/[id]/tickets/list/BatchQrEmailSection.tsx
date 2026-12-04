'use client';

import React, { useState } from 'react';
import { FaEnvelope, FaSpinner, FaCheckCircle, FaExclamationTriangle } from 'react-icons/fa';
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
import {
  triggerEventTicketQrBulkEmailServer,
  type EventTicketQrBulkEmailResponse,
} from './ApiServerActions';

interface BatchQrEmailSectionProps {
  eventId: number;
}

export default function BatchQrEmailSection({ eventId }: BatchQrEmailSectionProps) {
  const [showSection, setShowSection] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<EventTicketQrBulkEmailResponse | null>(null);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);

  const handleTrigger = async () => {
    setLoading(true);
    setError(null);
    setSuccess(false);
    setResponse(null);

    try {
      const result = await triggerEventTicketQrBulkEmailServer({ eventId });
      setResponse(result);
      setSuccess(true);
      setShowConfirmDialog(false);
    } catch (err: any) {
      console.error('[BatchQrEmailSection] Bulk QR email error:', err);
      setError(err.message || 'Failed to trigger bulk QR email job. Please try again.');
      setShowConfirmDialog(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="bg-white border-2 border-gray-200 rounded-lg p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Bulk QR Email</h3>
          <button
            onClick={() => setShowSection(!showSection)}
            className="px-4 py-2 bg-emerald-100 hover:bg-emerald-200 text-emerald-700 font-semibold rounded-lg transition-colors flex items-center gap-2"
            type="button"
          >
            <FaEnvelope className="w-4 h-4" />
            {showSection ? 'Hide' : 'Show'} Bulk QR Email Options
          </button>
        </div>

        {showSection && (
          <div className="space-y-4">
            <div className="bg-emerald-50 border-2 border-emerald-200 rounded-lg p-4">
              <p className="text-sm text-emerald-800 mb-2">
                Email ticket QR codes to all <strong>COMPLETED</strong> (issued) ticket holders for this
                event. The job runs asynchronously in the batch-jobs service and returns a job ID when
                started.
              </p>
              <p className="text-sm text-emerald-700 font-semibold">
                Skips PENDING, CANCELLED, REFUNDED, TEST_DATA, and DISPUTE tickets. Per-row “Send tickets and QR code” still
                works for one buyer at a time.
              </p>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-sm text-blue-800">
                Use this before event day to re-send QR codes to everyone who already paid. Unsubscribed
                recipients are skipped.
              </p>
            </div>

            {success && response && (
              <div className="bg-green-50 border-2 border-green-200 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <FaCheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-green-800 font-semibold mb-2">Bulk QR email job started successfully!</p>
                    <div className="text-sm text-green-700 space-y-1">
                      <p>
                        <strong>Job ID:</strong> {response.jobId}
                      </p>
                      <p>
                        <strong>Status:</strong> {response.status}
                      </p>
                      {response.estimatedRecords != null && (
                        <p>
                          <strong>Estimated recipients:</strong> {response.estimatedRecords}
                        </p>
                      )}
                      <p className="mt-2 text-xs">{response.message}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="bg-red-50 border-2 border-red-200 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <FaExclamationTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-red-800 font-semibold mb-1">Error</p>
                    <p className="text-sm text-red-700">{error}</p>
                  </div>
                </div>
              </div>
            )}

            <button
              onClick={() => setShowConfirmDialog(true)}
              disabled={loading}
              className="w-full flex-shrink-0 h-14 rounded-xl bg-emerald-100 hover:bg-emerald-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 px-6"
              title="Trigger Bulk QR Email"
              aria-label="Trigger Bulk QR Email"
              type="button"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-emerald-200 flex items-center justify-center">
                {loading ? (
                  <FaSpinner className="w-6 h-6 text-emerald-600 animate-spin" />
                ) : (
                  <FaEnvelope className="w-6 h-6 text-emerald-600" />
                )}
              </div>
              <span className="font-semibold text-emerald-700">
                {loading ? 'Starting Bulk QR Email...' : 'Email QR Codes to All Completed Tickets'}
              </span>
            </button>
          </div>
        )}
      </div>

      <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Bulk QR Email</AlertDialogTitle>
            <AlertDialogDescription>
              <div className="space-y-3 mt-2">
                <p>
                  Email ticket QR codes to all COMPLETED ticket holders for this event? This may send many
                  emails.
                </p>
                <p className="font-semibold text-gray-800">
                  PENDING, CANCELLED, REFUNDED, TEST_DATA, and DISPUTE tickets will not receive email.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-row gap-3 sm:gap-4">
            <AlertDialogCancel
              onClick={() => setShowConfirmDialog(false)}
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
              onClick={handleTrigger}
              disabled={loading}
              className="flex-1 flex-shrink-0 h-14 rounded-xl bg-emerald-100 hover:bg-emerald-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-emerald-200 flex items-center justify-center">
                {loading ? (
                  <svg className="animate-spin w-6 h-6 text-emerald-600" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                ) : (
                  <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                    />
                  </svg>
                )}
              </div>
              <span className="font-semibold text-emerald-700">{loading ? 'Starting...' : 'Send Bulk QR Email'}</span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
