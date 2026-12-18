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
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';

const MAX_BODY = 1600;

const STATUS_STYLES: Record<string, string> = {
  QUEUED: 'bg-amber-100 text-amber-800',
  ACCEPTED: 'bg-sky-100 text-sky-800',
  SENDING: 'bg-blue-100 text-blue-800',
  SENT: 'bg-blue-100 text-blue-800',
  DELIVERED: 'bg-green-100 text-green-800',
  READ: 'bg-emerald-100 text-emerald-800',
  FAILED: 'bg-red-100 text-red-800',
  UNDELIVERED: 'bg-rose-100 text-rose-800',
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
    <span className={`inline-flex px-3 py-1 rounded-full text-sm font-semibold font-['Plus_Jakarta_Sans'] ${STATUS_STYLES[s] || 'bg-violet-100 text-violet-800'}`}>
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

type ActionColor = 'green' | 'blue' | 'amber' | 'teal' | 'purple' | 'orange' | 'indigo' | 'cyan' | 'red' | 'fuchsia';

const ACTION_STYLES: Record<ActionColor, [string, string, string, string]> = {
  green: ['bg-green-200 hover:bg-green-300 border-2 border-green-500 shadow-md', 'bg-green-300', 'text-green-700', 'text-green-900'],
  blue: ['bg-blue-200 hover:bg-blue-300 border-2 border-blue-500 shadow-md', 'bg-blue-300', 'text-blue-700', 'text-blue-900'],
  amber: ['bg-amber-200 hover:bg-amber-300 border-2 border-amber-500 shadow-md', 'bg-amber-300', 'text-amber-700', 'text-amber-900'],
  teal: ['bg-teal-200 hover:bg-teal-300 border-2 border-teal-500 shadow-md', 'bg-teal-300', 'text-teal-700', 'text-teal-900'],
  purple: ['bg-purple-200 hover:bg-purple-300 border-2 border-purple-500 shadow-md', 'bg-purple-300', 'text-purple-700', 'text-purple-900'],
  orange: ['bg-orange-200 hover:bg-orange-300 border-2 border-orange-500 shadow-md', 'bg-orange-300', 'text-orange-700', 'text-orange-900'],
  indigo: ['bg-indigo-200 hover:bg-indigo-300 border-2 border-indigo-500 shadow-md', 'bg-indigo-300', 'text-indigo-700', 'text-indigo-900'],
  cyan: ['bg-cyan-200 hover:bg-cyan-300 border-2 border-cyan-500 shadow-md', 'bg-cyan-300', 'text-cyan-700', 'text-cyan-900'],
  red: ['bg-red-200 hover:bg-red-300 border-2 border-red-500 shadow-md', 'bg-red-300', 'text-red-700', 'text-red-900'],
  fuchsia: ['bg-fuchsia-200 hover:bg-fuchsia-300 border-2 border-fuchsia-500 shadow-md', 'bg-fuchsia-300', 'text-fuchsia-700', 'text-fuchsia-900'],
};

function ActionIcon({ color, path, busy }: { color: ActionColor; path: string; busy?: boolean }) {
  const styles = ACTION_STYLES[color];
  return (
    <div className={`flex-shrink-0 w-10 h-10 rounded-lg ${styles[1]} flex items-center justify-center`}>
      {busy ? (
        <svg className={`animate-spin w-6 h-6 ${styles[2]}`} fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      ) : (
        <svg className={`w-6 h-6 ${styles[2]}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={path} />
        </svg>
      )}
    </div>
  );
}

function ActionButton({
  color,
  label,
  onClick,
  disabled,
  busy,
  iconPath,
}: {
  color: ActionColor;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  busy?: boolean;
  iconPath: string;
}) {
  const styles = ACTION_STYLES[color];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      title={label}
      aria-label={label}
      className={`w-full flex-shrink-0 h-14 rounded-xl ${styles[0]} flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 px-4`}
    >
      <ActionIcon color={color} path={iconPath} busy={busy} />
      <span className={`font-['DM_Serif_Display'] font-semibold text-lg ${styles[3]}`}>{label}</span>
    </button>
  );
}

const ICON_SEND = 'M12 19l9 2-9-18-9 18 9-2zm0 0v-8';
const ICON_REFRESH = 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15';
const ICON_PLUG = 'M13 10V3L4 14h7v7l9-11h-7z';
const ICON_USERS =
  'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z';
const ICON_UPLOAD = 'M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12';
const ICON_TRASH = 'M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16';
const ICON_SETTINGS = 'M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14';
const ICON_CHECK = 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z';

const fieldClass =
  "w-full rounded-xl border-2 border-teal-300 bg-white px-4 py-3 text-lg font-['Plus_Jakarta_Sans'] text-teal-950 placeholder:text-teal-500 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-400";
const labelClass = "block text-lg font-['DM_Serif_Display'] font-semibold text-teal-900 mb-2";
const hintClass = "text-lg font-['Plus_Jakarta_Sans'] text-sky-800 mt-2";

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
    <AdminPageShell maxWidth="6xl">
      <AdminNavigation contextLine="Send WhatsApp messages and images for this tenant." />
      <AdminBreadcrumb
        accent="emerald-teal"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'WhatsApp Dashboard', href: '/admin/whatsapp/dashboard', tone: 'emerald' },
          { label: 'Send Message', tone: 'teal' },
        ]}
      />
      <AdminPageHero
        tone="emerald-teal"
        badges={[
          { label: 'WhatsApp', tone: 'emerald', uppercase: true },
          { label: 'Single & bulk send', tone: 'teal' },
        ]}
        title="WhatsApp"
        description="Send a test to one number first, then send to many. Images go out with the message."
        actions={
          <Link
            href="/admin/tenant-management/settings"
            title="WhatsApp on or off: Tenant Settings, Integrations"
            aria-label="WhatsApp on or off: Tenant Settings, Integrations"
            className="flex-shrink-0 h-14 rounded-xl bg-indigo-200 hover:bg-indigo-300 border-2 border-indigo-500 shadow-md flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-5"
          >
            <ActionIcon color="indigo" path={ICON_SETTINGS} />
            <span className="font-semibold text-base text-indigo-900">Tenant Settings</span>
          </Link>
        }
      />

      {pageError && (
        <div className="mb-6 rounded-xl border-2 border-red-300 bg-red-50 p-4 text-base font-['Plus_Jakarta_Sans'] text-red-800">{pageError}</div>
      )}

      {/* Connection */}
      <section className="mb-6 rounded-2xl border-2 border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-6 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center gap-5">
          <div className="flex-1">
            <h2 className="font-['DM_Serif_Display'] text-3xl font-semibold text-amber-900 mb-2">Connection</h2>
            {connection ? (
              <div className="text-base font-['Plus_Jakarta_Sans'] leading-relaxed">
                <p className={connection.success ? 'text-green-800 font-semibold' : 'text-red-800 font-semibold'}>{connection.message}</p>
                {connection.success && (
                  <p className="text-teal-800 mt-2">
                    Sender {connection.whatsappFrom?.replace('whatsapp:', '')} · Twilio account {connection.accountSid}
                  </p>
                )}
                {connection.errorCode === 'PLATFORM_SANDBOX' && (
                  <p className="mt-3 rounded-xl bg-amber-100 border-2 border-amber-300 p-3 text-amber-900">
                    Sandbox: each recipient must first send the sandbox join code (Twilio Console, Messaging, Try it out, Send a WhatsApp
                    message) to +1 415 523 8886. Free text only reaches numbers that messaged the sandbox in the last 24 hours.
                  </p>
                )}
              </div>
            ) : (
              <p className="text-base font-['Plus_Jakarta_Sans'] text-amber-800">{testingConnection ? 'Checking Twilio…' : 'Not checked yet'}</p>
            )}
          </div>
          <div className="md:w-64">
            <ActionButton color="amber" label="Test connection" iconPath={ICON_PLUG} onClick={runConnectionTest} busy={testingConnection} />
          </div>
        </div>
      </section>

      {/* Message */}
      <section className="mb-6 rounded-2xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-green-50 p-6 shadow-md">
        <h2 className="font-['DM_Serif_Display'] text-3xl font-semibold text-emerald-900 mb-4">Message</h2>
        <label htmlFor="wa-template" className={labelClass}>
          Approved template (needed for anyone who has not messaged you in the last 24 hours)
        </label>
        <select
          id="wa-template"
          value={templateId}
          onChange={(e) => {
            setTemplateId(e.target.value);
            setTemplateVars({});
          }}
          className={`${fieldClass} mb-2`}
        >
          <option value="">No template: free text and image (24 hour window only)</option>
          {templates.map((t) => (
            <option key={t.id} value={t.id} disabled={t.status !== 'APPROVED'}>
              {t.name} ({t.status.toLowerCase()})
            </option>
          ))}
        </select>
        <p className={`${hintClass} mb-5`}>
          {templates.length === 0
            ? 'No templates on this Twilio account yet. '
            : `${templates.filter((t) => t.status === 'APPROVED').length} of ${templates.length} approved. `}
          Create and submit templates in Twilio Console, Messaging, Content Template Builder.
        </p>
        {template && (
          <div className="mb-5 rounded-xl border-2 border-green-300 bg-green-50 p-4">
            {(template.parameters || []).map((p) => (
              <div key={p} className="mb-3">
                <label htmlFor={`wa-var-${p}`} className={labelClass}>
                  {`{{${p}}}`}
                </label>
                <input
                  id={`wa-var-${p}`}
                  value={templateVars[p] || ''}
                  onChange={(e) => setTemplateVars((prev) => ({ ...prev, [p]: e.target.value }))}
                  className={fieldClass}
                />
              </div>
            ))}
            <p className="text-base font-['Plus_Jakarta_Sans'] text-emerald-950 whitespace-pre-wrap">
              <span className="font-['DM_Serif_Display'] font-semibold">Preview: </span>
              {templatePreview || '(no text preview for this template type)'}
            </p>
            <p className={hintClass}>Every recipient gets the same values. Text and image below are not used with a template.</p>
          </div>
        )}
        <fieldset disabled={!!template} className={template ? 'opacity-50' : ''}>
        <label htmlFor="wa-body" className={labelClass}>
          Text
        </label>
        <textarea
          id="wa-body"
          value={body}
          onChange={(e) => setBody(e.target.value.slice(0, MAX_BODY))}
          rows={5}
          className={fieldClass}
          placeholder="Hello from KCNJ! Our next event is on Saturday at 6 PM."
        />
        <p className={hintClass}>
          {body.length}/{MAX_BODY}. WhatsApp formatting works: *bold*, _italic_.
        </p>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label htmlFor="wa-image-url" className={labelClass}>
              Image (optional)
            </label>
            <input
              id="wa-image-url"
              type="url"
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
              placeholder="https://… public JPG or PNG, or upload below"
              className={fieldClass}
            />
            <div className="mt-3">
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={uploading}
                title={uploading ? 'Uploading…' : 'Choose file'}
                aria-label={uploading ? 'Uploading…' : 'Choose file'}
                className="w-full sm:w-auto flex-shrink-0 h-14 rounded-xl bg-orange-200 hover:bg-orange-300 border-2 border-orange-500 shadow-md flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 px-5"
              >
                <ActionIcon color="orange" path={ICON_UPLOAD} busy={uploading} />
                <span className="font-['DM_Serif_Display'] font-semibold text-lg text-orange-900">
                  {uploading ? 'Uploading…' : 'Choose file'}
                </span>
              </button>
              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png"
                onChange={(e) => onPickImage(e.target.files?.[0])}
                disabled={uploading}
                className="sr-only"
                aria-hidden="true"
                tabIndex={-1}
              />
            </div>
            <p className={hintClass}>JPG or PNG, 5 MB or smaller. Uploads are saved to this tenant&apos;s media.</p>
            {uploadError && <p className="text-base font-['Plus_Jakarta_Sans'] text-red-700 mt-2">{uploadError}</p>}
          </div>
          {mediaUrl.trim() && (
            <div className="flex items-start gap-4 rounded-xl border-2 border-emerald-200 bg-white p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mediaUrl} alt="Image to send" className="max-h-40 rounded-lg border-2 border-emerald-200 object-contain" />
              <button
                type="button"
                onClick={() => setMediaUrl('')}
                title="Remove image"
                aria-label="Remove image"
                className="flex-shrink-0 h-14 rounded-xl bg-red-200 hover:bg-red-300 border-2 border-red-500 shadow-md flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-4"
              >
                <ActionIcon color="red" path={ICON_TRASH} />
                <span className="font-['DM_Serif_Display'] font-semibold text-lg text-red-900">Remove</span>
              </button>
            </div>
          )}
        </div>
        </fieldset>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Test send */}
        <section className="rounded-2xl border-2 border-green-200 bg-gradient-to-br from-green-50 via-white to-emerald-50 p-6 shadow-md">
          <h2 className="font-['DM_Serif_Display'] text-3xl font-semibold text-green-900 mb-2">1. Send a test</h2>
          <p className="font-['Plus_Jakarta_Sans'] text-lg text-teal-800 mb-4 leading-relaxed">One number, to check the text and image look right.</p>
          <label htmlFor="wa-test-number" className={labelClass}>
            WhatsApp number
          </label>
          <input
            id="wa-test-number"
            type="tel"
            value={testNumber}
            onChange={(e) => setTestNumber(e.target.value)}
            placeholder="+1 973 555 0100"
            className={`${fieldClass} mb-4`}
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
            <div className="mt-4 text-base font-['Plus_Jakarta_Sans']">
              <div className="flex items-center gap-2 flex-wrap">
                <StatusBadge status={testResult.status} />
                {testResult.messageId && <span className="text-sky-800 font-mono text-sm">{testResult.messageId}</span>}
              </div>
              {testResult.messageId && !testResult.errorCode && (
                <p className="text-teal-800 mt-2">Twilio accepted it. Use Check status below to see whether it was delivered.</p>
              )}
              {(testResult.errorCode || testResult.errorMessage) && (
                <p className="text-red-800 mt-2">{errorText(testResult.errorCode, testResult.errorMessage)}</p>
              )}
            </div>
          )}
        </section>

        {/* Bulk send */}
        <section className="rounded-2xl border-2 border-purple-200 bg-gradient-to-br from-purple-50 via-white to-fuchsia-50 p-6 shadow-md">
          <h2 className="font-['DM_Serif_Display'] text-3xl font-semibold text-purple-900 mb-2">2. Send to many</h2>
          <p className="font-['Plus_Jakarta_Sans'] text-lg text-purple-800 mb-4 leading-relaxed">
            Paste numbers and pick members. Only message people who agreed to get WhatsApp messages from you.
          </p>
          <label htmlFor="wa-numbers" className="block text-lg font-['DM_Serif_Display'] font-semibold text-purple-900 mb-2">
            Numbers (one per line or comma separated)
          </label>
          <textarea
            id="wa-numbers"
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            rows={4}
            className="w-full rounded-xl border-2 border-purple-200 bg-white px-4 py-3 text-base font-mono text-purple-950 placeholder:text-purple-300 focus:border-fuchsia-500 focus:ring-2 focus:ring-fuchsia-400"
            placeholder={'+19735550100\n+19735550101'}
          />

          <div className="mt-4">
            <div className="flex items-center justify-between gap-3 mb-2">
              <span className="text-base font-['DM_Serif_Display'] font-semibold text-purple-900">Members with a phone number ({members.length})</span>
              {members.length > 0 && (
                <button
                  type="button"
                  title={selectedMembers.size === members.length ? 'Clear all' : 'Select all'}
                  aria-label={selectedMembers.size === members.length ? 'Clear all' : 'Select all'}
                  className="flex-shrink-0 h-10 rounded-lg bg-cyan-200 hover:bg-cyan-300 border-2 border-cyan-500 shadow-md flex items-center justify-center gap-2 transition-all duration-300 hover:scale-105 px-3"
                  onClick={() =>
                    setSelectedMembers(selectedMembers.size === members.length ? new Set() : new Set(members.map((m) => m.id)))
                  }
                >
                  <span className="font-['DM_Serif_Display'] font-semibold text-sm text-cyan-800">
                    {selectedMembers.size === members.length ? 'Clear all' : 'Select all'}
                  </span>
                </button>
              )}
            </div>
            <div className="max-h-48 overflow-y-auto rounded-xl border-2 border-purple-200 bg-white divide-y divide-purple-100">
              {members.length === 0 && <p className="p-3 text-base font-['Plus_Jakarta_Sans'] text-purple-700">No members with a phone number.</p>}
              {members.map((m) => (
                <label key={m.id} className="flex items-center gap-3 p-3 text-base font-['Plus_Jakarta_Sans'] hover:bg-fuchsia-50 cursor-pointer">
                  <input type="checkbox" className="h-4 w-4 accent-purple-600" checked={selectedMembers.has(m.id)} onChange={() => toggleMember(m.id)} />
                  <span className="flex-1 text-purple-950">{m.name}</span>
                  <span className="font-mono text-fuchsia-800">{m.phone}</span>
                </label>
              ))}
            </div>
          </div>

          <label htmlFor="wa-campaign" className="block text-lg font-['DM_Serif_Display'] font-semibold text-purple-900 mt-4 mb-2">
            Name for this send (optional)
          </label>
          <input
            id="wa-campaign"
            value={campaignName}
            onChange={(e) => setCampaignName(e.target.value)}
            placeholder="December event reminder"
            className="w-full rounded-xl border-2 border-purple-200 bg-white px-4 py-3 text-base font-['Plus_Jakarta_Sans'] text-purple-950 placeholder:text-purple-300 focus:border-fuchsia-500 focus:ring-2 focus:ring-fuchsia-400 mb-4"
          />
          <ActionButton
            color="purple"
            label={`Send to ${bulkRecipients.length} number${bulkRecipients.length === 1 ? '' : 's'}`}
            iconPath={ICON_USERS}
            onClick={() => setConfirmBulk(true)}
            busy={sendingBulk}
            disabled={!ready || !hasContent || bulkRecipients.length === 0}
          />
          {bulkError && <p className="text-base font-['Plus_Jakarta_Sans'] text-red-800 mt-3">{bulkError}</p>}
          {bulkRejected.length > 0 && (
            <ul className="mt-3 text-base font-['Plus_Jakarta_Sans'] text-red-800 list-disc pl-5">
              {bulkRejected.map((r, i) => (
                <li key={i}>{r.errorMessage}</li>
              ))}
            </ul>
          )}
          {campaignId && (
            <div className="mt-4 rounded-xl bg-fuchsia-50 border-2 border-fuchsia-200 p-4 text-base font-['Plus_Jakarta_Sans']">
              <div className="flex items-center justify-between mb-3 gap-3">
                <span className="font-['DM_Serif_Display'] font-semibold text-fuchsia-900">{progress?.name || `Send #${campaignId}`}</span>
                <StatusBadge status={progress?.status || 'SENDING'} />
              </div>
              <div className="h-3 w-full rounded-full bg-fuchsia-200 overflow-hidden">
                <div
                  className="h-3 bg-emerald-500 transition-all"
                  style={{ width: `${progressTotal ? Math.min(100, Math.round((progressDone / progressTotal) * 100)) : 0}%` }}
                />
              </div>
              <p className="mt-3 text-purple-800">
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
      <section className="rounded-2xl border-2 border-blue-200 bg-gradient-to-br from-blue-50 via-white to-sky-50 p-6 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
          <div>
            <h2 className="font-['DM_Serif_Display'] text-3xl font-semibold text-blue-900">Recent messages</h2>
            <p className="font-['Plus_Jakarta_Sans'] text-lg text-sky-800 mt-1">Newest first. Check status asks Twilio whether a message was delivered or read.</p>
          </div>
          <div className="sm:w-52">
            <ActionButton color="blue" label="Refresh" iconPath={ICON_REFRESH} onClick={loadLogs} busy={logsLoading} />
          </div>
        </div>
        <div className="overflow-x-auto rounded-xl border-2 border-sky-200 bg-white">
          <table className="min-w-full text-base font-['Plus_Jakarta_Sans']">
            <thead>
              <tr className="bg-gradient-to-r from-sky-100 to-blue-100 text-left text-blue-900">
                <th className="p-3 font-['DM_Serif_Display'] font-semibold">Sent</th>
                <th className="p-3 font-['DM_Serif_Display'] font-semibold">To</th>
                <th className="p-3 font-['DM_Serif_Display'] font-semibold">Status</th>
                <th className="p-3 font-['DM_Serif_Display'] font-semibold">Message</th>
                <th className="p-3 font-['DM_Serif_Display'] font-semibold">Image</th>
                <th className="p-3 font-['DM_Serif_Display'] font-semibold">Problem</th>
                <th className="p-3 font-['DM_Serif_Display'] font-semibold" />
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-100">
              {logs.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-5 text-center text-base text-sky-800">
                    {logsLoading ? 'Loading…' : 'No WhatsApp messages yet for this tenant.'}
                  </td>
                </tr>
              )}
              {logs.map((l) => (
                <tr key={l.id} className="align-top">
                  <td className="p-3 whitespace-nowrap text-teal-800">{new Date(l.sentAt).toLocaleString()}</td>
                  <td className="p-3 whitespace-nowrap font-mono text-blue-900">{l.recipientPhone}</td>
                  <td className="p-3">
                    <StatusBadge status={l.status} />
                    {l.type === 'BULK' && <span className="ml-2 text-sm font-semibold text-fuchsia-700">bulk</span>}
                  </td>
                  <td className="p-3 max-w-xs text-teal-950 whitespace-pre-wrap break-words">{l.messageBody}</td>
                  <td className="p-3">
                    {l.mediaUrl ? (
                      <a href={l.mediaUrl} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={l.mediaUrl} alt="" className="h-12 w-12 rounded-lg object-cover border-2 border-sky-200" />
                      </a>
                    ) : null}
                  </td>
                  <td className="p-3 max-w-xs text-red-800">{errorText(l.errorCode, l.errorMessage)}</td>
                  <td className="p-3 whitespace-nowrap">
                    {l.messageSid && (
                      <button
                        type="button"
                        onClick={() => onCheckStatus(l.messageSid!)}
                        disabled={checkingSid === l.messageSid}
                        title={checkingSid === l.messageSid ? 'Checking…' : 'Check status'}
                        aria-label={checkingSid === l.messageSid ? 'Checking…' : 'Check status'}
                        className="h-10 rounded-lg bg-teal-200 hover:bg-teal-300 border-2 border-teal-500 shadow-md inline-flex items-center justify-center gap-2 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 px-3"
                      >
                        <svg className="w-5 h-5 text-teal-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={ICON_CHECK} />
                        </svg>
                        <span className="font-['DM_Serif_Display'] font-semibold text-sm text-teal-800">
                          {checkingSid === l.messageSid ? 'Checking…' : 'Check status'}
                        </span>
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
            <AlertDialogCancel className="flex-1 flex-shrink-0 h-14 rounded-xl bg-blue-200 hover:bg-blue-300 border-2 border-blue-500 shadow-md flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105">
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <span className="font-['DM_Serif_Display'] font-semibold text-base text-blue-800">Cancel</span>
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={onSendBulk}
              className="flex-1 flex-shrink-0 h-14 rounded-xl bg-green-200 hover:bg-green-300 border-2 border-green-500 shadow-md flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={ICON_SEND} />
                </svg>
              </div>
              <span className="font-['DM_Serif_Display'] font-semibold text-base text-green-800">Send</span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminPageShell>
  );
}
