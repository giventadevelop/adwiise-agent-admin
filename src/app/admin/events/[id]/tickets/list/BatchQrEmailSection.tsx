'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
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
import { fetchPromotionEmailTemplatesServer } from '@/app/admin/promotion-emails/ApiServerActions';
import type { PromotionEmailTemplateDTO } from '@/types';
import {
  triggerEventTicketQrBulkEmailServer,
  type EventTicketQrBulkEmailResponse,
} from './ApiServerActions';

interface BatchQrEmailSectionProps {
  eventId: number;
}

const NONE_VALUE = '';

export default function BatchQrEmailSection({ eventId }: BatchQrEmailSectionProps) {
  const [showSection, setShowSection] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<EventTicketQrBulkEmailResponse | null>(null);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);

  const [templates, setTemplates] = useState<PromotionEmailTemplateDTO[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templatesError, setTemplatesError] = useState<string | null>(null);
  /** Empty string = no template (event/tenant branding). */
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(NONE_VALUE);

  useEffect(() => {
    if (!showSection || !eventId) return;

    let cancelled = false;
    (async () => {
      setTemplatesLoading(true);
      setTemplatesError(null);
      try {
        const { templates: rows } = await fetchPromotionEmailTemplatesServer({
          eventId,
          isActive: true,
          sort: 'id,desc',
          size: 50,
        });
        if (cancelled) return;
        const list = Array.isArray(rows) ? rows : [];
        setTemplates(list);
        // Smart-default to newest active EVENT_PROMOTION for this event
        if (list.length > 0 && list[0]?.id != null) {
          setSelectedTemplateId(String(list[0].id));
        } else {
          setSelectedTemplateId(NONE_VALUE);
        }
      } catch (err: any) {
        if (cancelled) return;
        console.error('[BatchQrEmailSection] Failed to load templates:', err);
        setTemplates([]);
        setSelectedTemplateId(NONE_VALUE);
        setTemplatesError(err?.message || 'Unable to load email templates.');
      } finally {
        if (!cancelled) setTemplatesLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [showSection, eventId]);

  const selectedTemplate = templates.find((t) => String(t.id) === selectedTemplateId) || null;

  const handleTrigger = async () => {
    setLoading(true);
    setError(null);
    setSuccess(false);
    setResponse(null);

    try {
      const templateId =
        selectedTemplateId && selectedTemplateId !== NONE_VALUE
          ? Number(selectedTemplateId)
          : undefined;
      const result = await triggerEventTicketQrBulkEmailServer({
        eventId,
        ...(templateId && !Number.isNaN(templateId) ? { templateId } : {}),
      });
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

            {/* Template picker — branding wrap (header / footer / subject / from) */}
            <div className="border-2 border-purple-200 bg-purple-50 rounded-lg p-4 space-y-3">
              <label htmlFor="bulk-qr-template" className="block text-sm font-semibold text-purple-900">
                Email branding template (optional)
              </label>
              <p className="text-sm text-purple-800">
                Ticket QR codes and the ticket table stay the same. A selected promotion template supplies
                header image, footer HTML, subject, and from-address when set.
              </p>

              {templatesLoading ? (
                <div className="flex items-center gap-2 text-sm text-purple-700">
                  <FaSpinner className="w-4 h-4 animate-spin" />
                  Loading templates…
                </div>
              ) : templatesError ? (
                <p className="text-sm text-red-700">{templatesError}</p>
              ) : templates.length === 0 ? (
                <div className="space-y-2">
                  <p className="text-sm text-purple-800">
                    No active promotion templates for this event. Emails will use the event header and
                    tenant footer.
                  </p>
                  <Link
                    href="/admin/promotion-emails"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-purple-700 hover:text-purple-900 underline"
                  >
                    Create a template
                  </Link>
                </div>
              ) : (
                <>
                  <select
                    id="bulk-qr-template"
                    value={selectedTemplateId}
                    onChange={(e) => setSelectedTemplateId(e.target.value)}
                    className="mt-1 block w-full border border-purple-300 rounded-xl focus:border-purple-500 focus:ring-purple-500 px-4 py-3 text-base bg-white"
                  >
                    <option value={NONE_VALUE}>Use event/tenant branding (no template)</option>
                    {templates.map((t) => (
                      <option key={t.id} value={String(t.id)}>
                        {t.templateName || `Template #${t.id}`}
                        {t.subject ? ` — ${t.subject}` : ''}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-purple-700">
                    Need a different look?{' '}
                    <Link href="/admin/promotion-emails" className="font-semibold underline">
                      Manage or create templates
                    </Link>
                  </p>
                </>
              )}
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
                <p className="text-sm text-gray-700">
                  <strong>Branding:</strong>{' '}
                  {selectedTemplate
                    ? `${selectedTemplate.templateName || `Template #${selectedTemplate.id}`}${
                        selectedTemplate.subject ? ` (${selectedTemplate.subject})` : ''
                      }`
                    : 'Event/tenant defaults (no promotion template)'}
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
