'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import AdminNavigation from '@/components/AdminNavigation';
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
import type {
  WhatsAppCampaignProgressDTO,
  WhatsAppConnectionStatusDTO,
  WhatsAppLogRowDTO,
  WhatsAppMemberRecipientDTO,
  WhatsAppSendResultDTO,
  WhatsAppTemplateDTO,
} from '@/types';
import { useAdminTenantId } from '../../AdminTenantContext';
import {
  fetchWhatsAppCampaignProgressServer,
  fetchWhatsAppLogsServer,
  fetchWhatsAppMemberRecipientsServer,
  fetchWhatsAppTemplatesServer,
  refreshWhatsAppMessageStatusServer,
  sendWhatsAppBulkServer,
  sendWhatsAppMessageServer,
  testWhatsAppConnectionServer,
  uploadWhatsAppImageServer,
} from './ApiServerActions';

const MAX_BODY = 1600;

const STATUS_STYLES: Record<string, string> = {
  QUEUED: 'bg-gray-100 text-gray-700',
  ACCEPTED: 'bg-gray-100 text-gray-700',
  SENDING: 'bg-blue-100 text-blue-700',
  SENT: 'bg-blue-100 text-blue-700',
  DELIVERED: 'bg-green-100 text-green-700',
  READ: 'bg-emerald-100 text-emerald-700',
  FAILED: 'bg-red-100 text-red-700',
  UNDELIVERED: 'bg-red-100 text-red-700',
};

/** Twilio errors an admin is likely to hit while testing, in plain words. */
const ERROR_HINTS: Record<string, string> = {
  '63015': 'This number has not joined the Twilio sandbox. From that phone, send the sandbox join code to +1 415 523 8886.',
  '63016': 'Outside the 24 hour window. Free text only reaches people who messaged you in the last 24 hours; others need an approved template.',
  '63007': 'The sender is not a WhatsApp sender on this Twilio account.',
  '63003': 'This number is not on WhatsApp, or WhatsApp could not reach it.',
  '21211': 'Not a valid phone number.',
  '21620': 'Twilio could not download the image. Use a public JPG or PNG URL.',
  INVALID_PHONE: 'Use the full number with country code, for example +1 973 555 0100.',
};

function StatusBadge({ status }: { status?: string | null }) {
  const s = (status || 'UNKNOWN').toUpperCase();
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${STATUS_STYLES[s] || 'bg-gray-100 text-gray-700'}`}>
      {s}
    </span>
  );
}

function errorText(code?: string | null, message?: string | null): string {
  if (!code && !message) return '';
  const hint = code ? ERROR_HINTS[code] : undefined;
  return hint ? `${hint} (${code})` : `${message || ''}${code ? ` (${code})` : ''}`;
}

/** Splits pasted text into phone numbers (one per line, or comma / semicolon separated). */
function parseNumbers(text: string): string[] {
  return text
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function ActionButton({
  color,
  label,
  onClick,
  disabled,
  busy,
  iconPath,
}: {
  color: 'green' | 'blue' | 'gray' | 'teal' | 'purple';
  label: string;
  onClick: () => void;
  disabled?: boolean;
  busy?: boolean;
  iconPath: string;
}) {
  // Full class names so Tailwind keeps them (no dynamic class building).
  const styles = {
    green: ['bg-green-100 hover:bg-green-200', 'bg-green-200', 'text-green-600', 'text-green-700'],
    blue: ['bg-blue-100 hover:bg-blue-200', 'bg-blue-200', 'text-blue-600', 'text-blue-700'],
    gray: ['bg-gray-100 hover:bg-gray-200', 'bg-gray-200', 'text-gray-600', 'text-gray-700'],
    teal: ['bg-teal-100 hover:bg-teal-200', 'bg-teal-200', 'text-teal-600', 'text-teal-700'],
    purple: ['bg-purple-100 hover:bg-purple-200', 'bg-purple-200', 'text-purple-600', 'text-purple-700'],
  }[color];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      title={label}
      aria-label={label}
      className={`w-full flex-shrink-0 h-14 rounded-xl ${styles[0]} flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100`}
    >
      <div className={`flex-shrink-0 w-10 h-10 rounded-lg ${styles[1]} flex items-center justify-center`}>
        {busy ? (
          <svg className={`animate-spin w-6 h-6 ${styles[2]}`} fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        ) : (
          <svg className={`w-6 h-6 ${styles[2]}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={iconPath} />
          </svg>
        )}
      </div>
      <span className={`font-semibold ${styles[3]}`}>{label}</span>
    </button>
  );
}

const ICON_SEND = 'M12 19l9 2-9-18-9 18 9-2zm0 0v-8';
const ICON_REFRESH = 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15';
const ICON_PLUG = 'M13 10V3L4 14h7v7l9-11h-7z';
const ICON_USERS =
  'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z';

export default function WhatsAppSendClient() {
  const tenantId = useAdminTenantId();

  const [connection, setConnection] = useState<WhatsAppConnectionStatusDTO | null>(null);
  const [testingConnection, setTestingConnection] = useState(false);

  const [body, setBody] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [templates, setTemplates] = useState<WhatsAppTemplateDTO[]>([]);
  const [templateId, setTemplateId] = useState('');
  const [templateVars, setTemplateVars] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const [testNumber, setTestNumber] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [testResult, setTestResult] = useState<WhatsAppSendResultDTO | null>(null);

  const [pasted, setPasted] = useState('');
  const [members, setMembers] = useState<WhatsAppMemberRecipientDTO[]>([]);
  const [selectedMembers, setSelectedMembers] = useState<Set<number>>(new Set());
  const [campaignName, setCampaignName] = useState('');
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [sendingBulk, setSendingBulk] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkRejected, setBulkRejected] = useState<WhatsAppSendResultDTO[]>([]);
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [progress, setProgress] = useState<WhatsAppCampaignProgressDTO | null>(null);

  const [logs, setLogs] = useState<WhatsAppLogRowDTO[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [checkingSid, setCheckingSid] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const bulkRecipients = useMemo(() => {
    const fromMembers = members.filter((m) => selectedMembers.has(m.id)).map((m) => m.phone);
    return Array.from(new Set([...parseNumbers(pasted), ...fromMembers]));
  }, [pasted, members, selectedMembers]);

  const template = templates.find((t) => t.id === templateId) || null;
  const templatePreview = template?.content
    ? template.content.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (m, k) => templateVars[k] || m)
    : '';
  const templateReady = !!template && (template.parameters || []).every((p) => (templateVars[p] || '').trim() !== '');
  const hasContent = template ? templateReady : body.trim() !== '' || mediaUrl.trim() !== '';
  /** What goes in the send request: an approved template, or free text with an optional image. */
  const content = () =>
    template
      ? { contentSid: template.id, contentVariables: templateVars }
      : { messageBody: body.trim() || undefined, mediaUrl: mediaUrl.trim() || undefined };
  const ready = !!connection?.success;

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      setLogs(await fetchWhatsAppLogsServer({ tenantId, size: 50 }));
    } catch (e: any) {
      setPageError(e?.message || 'Could not load recent messages');
    } finally {
      setLogsLoading(false);
    }
  }, [tenantId]);

  const runConnectionTest = useCallback(async () => {
    setTestingConnection(true);
    try {
      setConnection(await testWhatsAppConnectionServer(tenantId));
      setPageError(null);
    } catch (e: any) {
      setConnection(null);
      setPageError(e?.message || 'Select a tenant in the admin bar first');
    } finally {
      setTestingConnection(false);
    }
  }, [tenantId]);

  useEffect(() => {
    setConnection(null);
    setTestResult(null);
    setCampaignId(null);
    setProgress(null);
    setSelectedMembers(new Set());
    runConnectionTest();
    loadLogs();
    fetchWhatsAppMemberRecipientsServer(tenantId)
      .then(setMembers)
      .catch(() => setMembers([]));
    setTemplateId('');
    setTemplateVars({});
    fetchWhatsAppTemplatesServer(tenantId)
      .then(setTemplates)
      .catch(() => setTemplates([]));
  }, [tenantId, runConnectionTest, loadLogs]);

  // Poll bulk progress until the campaign leaves SENDING.
  useEffect(() => {
    if (!campaignId) return;
    let stopped = false;
    const tick = async () => {
      const p = await fetchWhatsAppCampaignProgressServer(campaignId, tenantId).catch(() => null);
      if (stopped) return;
      if (p) setProgress(p);
      if (p && p.status !== 'SENDING') {
        loadLogs();
        return;
      }
      setTimeout(tick, 3000);
    };
    tick();
    return () => {
      stopped = true;
    };
  }, [campaignId, tenantId, loadLogs]);

  const onPickImage = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      if (tenantId) fd.append('tenantId', tenantId);
      const res = await uploadWhatsAppImageServer(fd);
      if ('url' in res) setMediaUrl(res.url);
      else setUploadError(res.error);
    } catch (e: any) {
      setUploadError(e?.message || 'Upload failed');
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const onSendTest = async () => {
    setSendingTest(true);
    setTestResult(null);
    try {
      const res = await sendWhatsAppMessageServer({
        tenantId,
        to: testNumber,
        ...content(),
      });
      setTestResult(res);
      loadLogs();
    } catch (e: any) {
      setTestResult({ status: 'FAILED', errorMessage: e?.message || 'Send failed' });
    } finally {
      setSendingTest(false);
    }
  };

  const onSendBulk = async () => {
    setConfirmBulk(false);
    setSendingBulk(true);
    setBulkError(null);
    setBulkRejected([]);
    setProgress(null);
    try {
      const res = await sendWhatsAppBulkServer({
        tenantId,
        recipients: bulkRecipients,
        ...content(),
        campaignName: campaignName.trim() || undefined,
      });
      if (res.ok) {
        setCampaignId(res.result.campaignId);
        setBulkRejected(res.result.results || []);
      } else {
        setBulkError(res.error);
      }
    } catch (e: any) {
      setBulkError(e?.message || 'Bulk send failed');
    } finally {
      setSendingBulk(false);
    }
  };

  const onCheckStatus = async (sid: string) => {
    setCheckingSid(sid);
    try {
      await refreshWhatsAppMessageStatusServer(sid, tenantId);
      await loadLogs();
    } finally {
      setCheckingSid(null);
    }
  };

  const toggleMember = (id: number) =>
    setSelectedMembers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const progressDone = progress ? progress.processed : 0;
  const progressTotal = campaignId ? Math.max(bulkRecipients.length - bulkRejected.length, progressDone) : 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8" style={{ paddingTop: '180px' }}>
      <AdminNavigation contextLine="Send WhatsApp messages and images for this tenant." />

      <div className="mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">WhatsApp</h1>
          <p className="text-gray-600">Send a test to one number first, then send to many. Images go out with the message.</p>
        </div>
        <Link href="/admin/tenant-management/settings" className="text-sm text-blue-700 hover:underline">
          WhatsApp on or off: Tenant Settings, Integrations
        </Link>
      </div>

      {pageError && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{pageError}</div>}

      {/* Connection */}
      <section className="mb-6 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center gap-4">
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-gray-900 mb-1">Connection</h2>
            {connection ? (
              <div className="text-sm">
                <p className={connection.success ? 'text-green-700' : 'text-red-700'}>{connection.message}</p>
                {connection.success && (
                  <p className="text-gray-600 mt-1">
                    Sender {connection.whatsappFrom?.replace('whatsapp:', '')} · Twilio account {connection.accountSid}
                  </p>
                )}
                {connection.errorCode === 'PLATFORM_SANDBOX' && (
                  <p className="mt-2 rounded-md bg-amber-50 border border-amber-200 p-2 text-amber-800">
                    Sandbox: each recipient must first send the sandbox join code (Twilio Console, Messaging, Try it out, Send a WhatsApp
                    message) to +1 415 523 8886. Free text only reaches numbers that messaged the sandbox in the last 24 hours.
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-gray-500">{testingConnection ? 'Checking Twilio…' : 'Not checked yet'}</p>
            )}
          </div>
          <div className="md:w-56">
            <ActionButton color="gray" label="Test connection" iconPath={ICON_PLUG} onClick={runConnectionTest} busy={testingConnection} />
          </div>
        </div>
      </section>

      {/* Message */}
      <section className="mb-6 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900 mb-3">Message</h2>
        <label htmlFor="wa-template" className="block text-sm font-medium text-gray-700 mb-1">
          Approved template (needed for anyone who has not messaged you in the last 24 hours)
        </label>
        <select
          id="wa-template"
          value={templateId}
          onChange={(e) => {
            setTemplateId(e.target.value);
            setTemplateVars({});
          }}
          className="w-full rounded-lg border border-gray-300 p-2 text-sm mb-1 focus:border-green-500 focus:ring-green-500"
        >
          <option value="">No template: free text and image (24 hour window only)</option>
          {templates.map((t) => (
            <option key={t.id} value={t.id} disabled={t.status !== 'APPROVED'}>
              {t.name} ({t.status.toLowerCase()})
            </option>
          ))}
        </select>
        <p className="text-xs text-gray-500 mb-4">
          {templates.length === 0
            ? 'No templates on this Twilio account yet. '
            : `${templates.filter((t) => t.status === 'APPROVED').length} of ${templates.length} approved. `}
          Create and submit templates in Twilio Console, Messaging, Content Template Builder.
        </p>
        {template && (
          <div className="mb-4 rounded-lg border border-green-200 bg-green-50 p-3">
            {(template.parameters || []).map((p) => (
              <div key={p} className="mb-2">
                <label htmlFor={`wa-var-${p}`} className="block text-sm font-medium text-gray-700 mb-1">
                  {`{{${p}}}`}
                </label>
                <input
                  id={`wa-var-${p}`}
                  value={templateVars[p] || ''}
                  onChange={(e) => setTemplateVars((prev) => ({ ...prev, [p]: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:border-green-500 focus:ring-green-500"
                />
              </div>
            ))}
            <p className="text-sm text-gray-800 whitespace-pre-wrap">
              <span className="font-medium">Preview: </span>
              {templatePreview || '(no text preview for this template type)'}
            </p>
            <p className="text-xs text-gray-500 mt-1">Every recipient gets the same values. Text and image below are not used with a template.</p>
          </div>
        )}
        <fieldset disabled={!!template} className={template ? 'opacity-50' : ''}>
        <label htmlFor="wa-body" className="block text-sm font-medium text-gray-700 mb-1">
          Text
        </label>
        <textarea
          id="wa-body"
          value={body}
          onChange={(e) => setBody(e.target.value.slice(0, MAX_BODY))}
          rows={5}
          className="w-full rounded-lg border border-gray-300 p-3 text-sm focus:border-green-500 focus:ring-green-500"
          placeholder="Hello from KCNJ! Our next event is on Saturday at 6 PM."
        />
        <p className="text-xs text-gray-500 mt-1">
          {body.length}/{MAX_BODY}. WhatsApp formatting works: *bold*, _italic_.
        </p>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="wa-image-url" className="block text-sm font-medium text-gray-700 mb-1">
              Image (optional)
            </label>
            <input
              id="wa-image-url"
              type="url"
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
              placeholder="https://… public JPG or PNG, or upload below"
              className="w-full rounded-lg border border-gray-300 p-2 text-sm focus:border-green-500 focus:ring-green-500"
            />
            <div className="mt-2 flex items-center gap-3">
              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png"
                onChange={(e) => onPickImage(e.target.files?.[0])}
                disabled={uploading}
                className="text-sm"
              />
              {uploading && <span className="text-sm text-gray-500">Uploading…</span>}
            </div>
            <p className="text-xs text-gray-500 mt-1">JPG or PNG, 5 MB or smaller. Uploads are saved to this tenant's media.</p>
            {uploadError && <p className="text-sm text-red-600 mt-1">{uploadError}</p>}
          </div>
          {mediaUrl.trim() && (
            <div className="flex items-start gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mediaUrl} alt="Image to send" className="max-h-40 rounded-lg border border-gray-200 object-contain" />
              <button type="button" onClick={() => setMediaUrl('')} className="text-sm text-red-600 hover:underline">
                Remove
              </button>
            </div>
          )}
        </div>
        </fieldset>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Test send */}
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900 mb-1">1. Send a test</h2>
          <p className="text-sm text-gray-600 mb-3">One number, to check the text and image look right.</p>
          <label htmlFor="wa-test-number" className="block text-sm font-medium text-gray-700 mb-1">
            WhatsApp number
          </label>
          <input
            id="wa-test-number"
            type="tel"
            value={testNumber}
            onChange={(e) => setTestNumber(e.target.value)}
            placeholder="+1 973 555 0100"
            className="w-full rounded-lg border border-gray-300 p-2 text-sm mb-3 focus:border-green-500 focus:ring-green-500"
          />
          <ActionButton
            color="green"
            label={sendingTest ? 'Sending…' : 'Send test'}
            iconPath={ICON_SEND}
            onClick={onSendTest}
            busy={sendingTest}
            disabled={!ready || !hasContent || testNumber.trim() === ''}
          />
          {testResult && (
            <div className="mt-3 text-sm">
              <div className="flex items-center gap-2">
                <StatusBadge status={testResult.status} />
                {testResult.messageId && <span className="text-gray-500 font-mono text-xs">{testResult.messageId}</span>}
              </div>
              {testResult.messageId && !testResult.errorCode && (
                <p className="text-gray-600 mt-1">Twilio accepted it. Use Check status below to see whether it was delivered.</p>
              )}
              {(testResult.errorCode || testResult.errorMessage) && (
                <p className="text-red-700 mt-1">{errorText(testResult.errorCode, testResult.errorMessage)}</p>
              )}
            </div>
          )}
        </section>

        {/* Bulk send */}
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900 mb-1">2. Send to many</h2>
          <p className="text-sm text-gray-600 mb-3">
            Paste numbers and pick members. Only message people who agreed to get WhatsApp messages from you.
          </p>
          <label htmlFor="wa-numbers" className="block text-sm font-medium text-gray-700 mb-1">
            Numbers (one per line or comma separated)
          </label>
          <textarea
            id="wa-numbers"
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            rows={4}
            className="w-full rounded-lg border border-gray-300 p-2 text-sm font-mono focus:border-green-500 focus:ring-green-500"
            placeholder={'+19735550100\n+19735550101'}
          />

          <div className="mt-3">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm font-medium text-gray-700">Members with a phone number ({members.length})</span>
              {members.length > 0 && (
                <button
                  type="button"
                  className="text-sm text-blue-700 hover:underline"
                  onClick={() =>
                    setSelectedMembers(selectedMembers.size === members.length ? new Set() : new Set(members.map((m) => m.id)))
                  }
                >
                  {selectedMembers.size === members.length ? 'Clear all' : 'Select all'}
                </button>
              )}
            </div>
            <div className="max-h-40 overflow-y-auto rounded-lg border border-gray-200 divide-y">
              {members.length === 0 && <p className="p-2 text-sm text-gray-500">No members with a phone number.</p>}
              {members.map((m) => (
                <label key={m.id} className="flex items-center gap-2 p-2 text-sm hover:bg-gray-50 cursor-pointer">
                  <input type="checkbox" checked={selectedMembers.has(m.id)} onChange={() => toggleMember(m.id)} />
                  <span className="flex-1 text-gray-800">{m.name}</span>
                  <span className="font-mono text-gray-500">{m.phone}</span>
                </label>
              ))}
            </div>
          </div>

          <label htmlFor="wa-campaign" className="block text-sm font-medium text-gray-700 mt-3 mb-1">
            Name for this send (optional)
          </label>
          <input
            id="wa-campaign"
            value={campaignName}
            onChange={(e) => setCampaignName(e.target.value)}
            placeholder="December event reminder"
            className="w-full rounded-lg border border-gray-300 p-2 text-sm mb-3 focus:border-green-500 focus:ring-green-500"
          />
          <ActionButton
            color="purple"
            label={`Send to ${bulkRecipients.length} number${bulkRecipients.length === 1 ? '' : 's'}`}
            iconPath={ICON_USERS}
            onClick={() => setConfirmBulk(true)}
            busy={sendingBulk}
            disabled={!ready || !hasContent || bulkRecipients.length === 0}
          />
          {bulkError && <p className="text-sm text-red-700 mt-2">{bulkError}</p>}
          {bulkRejected.length > 0 && (
            <ul className="mt-2 text-sm text-red-700 list-disc pl-5">
              {bulkRejected.map((r, i) => (
                <li key={i}>{r.errorMessage}</li>
              ))}
            </ul>
          )}
          {campaignId && (
            <div className="mt-3 rounded-lg bg-gray-50 border border-gray-200 p-3 text-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium text-gray-800">{progress?.name || `Send #${campaignId}`}</span>
                <StatusBadge status={progress?.status || 'SENDING'} />
              </div>
              <div className="h-2 w-full rounded-full bg-gray-200 overflow-hidden">
                <div
                  className="h-2 bg-green-500 transition-all"
                  style={{ width: `${progressTotal ? Math.min(100, Math.round((progressDone / progressTotal) * 100)) : 0}%` }}
                />
              </div>
              <p className="mt-2 text-gray-600">
                {progressDone} of {progressTotal} processed
                {progress &&
                  Object.entries(progress.byStatus).map(([k, v]) => (
                    <span key={k} className="ml-2">
                      · {k.toLowerCase()} {v}
                    </span>
                  ))}
              </p>
            </div>
          )}
        </section>
      </div>

      {/* History */}
      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Recent messages</h2>
            <p className="text-sm text-gray-600">Newest first. Check status asks Twilio whether a message was delivered or read.</p>
          </div>
          <div className="sm:w-48">
            <ActionButton color="blue" label="Refresh" iconPath={ICON_REFRESH} onClick={loadLogs} busy={logsLoading} />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="bg-gradient-to-r from-green-50 to-emerald-50 text-left text-gray-700">
                <th className="p-2 font-semibold">Sent</th>
                <th className="p-2 font-semibold">To</th>
                <th className="p-2 font-semibold">Status</th>
                <th className="p-2 font-semibold">Message</th>
                <th className="p-2 font-semibold">Image</th>
                <th className="p-2 font-semibold">Problem</th>
                <th className="p-2 font-semibold" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {logs.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-4 text-center text-gray-500">
                    {logsLoading ? 'Loading…' : 'No WhatsApp messages yet for this tenant.'}
                  </td>
                </tr>
              )}
              {logs.map((l) => (
                <tr key={l.id} className="align-top">
                  <td className="p-2 whitespace-nowrap text-gray-600">{new Date(l.sentAt).toLocaleString()}</td>
                  <td className="p-2 whitespace-nowrap font-mono">{l.recipientPhone}</td>
                  <td className="p-2">
                    <StatusBadge status={l.status} />
                    {l.type === 'BULK' && <span className="ml-1 text-xs text-gray-500">bulk</span>}
                  </td>
                  <td className="p-2 max-w-xs text-gray-800 whitespace-pre-wrap break-words">{l.messageBody}</td>
                  <td className="p-2">
                    {l.mediaUrl ? (
                      <a href={l.mediaUrl} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={l.mediaUrl} alt="" className="h-10 w-10 rounded object-cover border" />
                      </a>
                    ) : null}
                  </td>
                  <td className="p-2 max-w-xs text-red-700">{errorText(l.errorCode, l.errorMessage)}</td>
                  <td className="p-2 whitespace-nowrap">
                    {l.messageSid && (
                      <button
                        type="button"
                        onClick={() => onCheckStatus(l.messageSid!)}
                        disabled={checkingSid === l.messageSid}
                        className="text-blue-700 hover:underline disabled:opacity-50"
                      >
                        {checkingSid === l.messageSid ? 'Checking…' : 'Check status'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <AlertDialog open={confirmBulk} onOpenChange={setConfirmBulk}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send to {bulkRecipients.length} WhatsApp numbers?</AlertDialogTitle>
            <AlertDialogDescription>
              Each number gets {template ? `the template "${template.name}"` : 'this message'}{!template && mediaUrl.trim() ? ' and the image' : ''}, about one per second. A sent WhatsApp message cannot be
              taken back.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-row gap-3 sm:gap-4">
            <AlertDialogCancel className="flex-1 flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105">
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700">Cancel</span>
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={onSendBulk}
              className="flex-1 flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={ICON_SEND} />
                </svg>
              </div>
              <span className="font-semibold text-green-700">Send</span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
