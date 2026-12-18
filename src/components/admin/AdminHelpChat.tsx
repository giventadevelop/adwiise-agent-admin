'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useAdminAccess } from '@/app/admin/AdminTenantContext';
import RetailBusyDialog from '@/components/retail/RetailBusyDialog';
import { suggestedChipsForPath } from '@/lib/adminHelp/knowledge/routeMap';
import './admin-ai-orb.css';

type AnswerSource = {
  backend: 'bedrock' | 'stub';
  fallbackReason: 'disabled' | 'error' | 'empty' | null;
  modelId: string | null;
};

function AdminAiLavaIcon({
  className = 'w-10 h-10',
  thinking = false,
}: {
  className?: string;
  thinking?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={`admin-ai-lava ${thinking ? 'admin-ai-lava--thinking' : ''} ${className}`}
    >
      <span className="admin-ai-lava__aura" />
      <span className="admin-ai-lava__body">
        <span className="admin-ai-lava__wax admin-ai-lava__wax--1" />
        <span className="admin-ai-lava__wax admin-ai-lava__wax--2" />
        <span className="admin-ai-lava__wax admin-ai-lava__wax--3" />
        <span className="admin-ai-lava__spec" />
        <span className="admin-ai-lava__rim" />
      </span>
      <span className="admin-ai-lava__bead admin-ai-lava__bead--1" />
      <span className="admin-ai-lava__bead admin-ai-lava__bead--2" />
      <span className="admin-ai-lava__bead admin-ai-lava__bead--3" />
    </span>
  );
}

/** Short status under each answer: AI (Bedrock) or saved help, and why. */
function describeSource(source: AnswerSource): { label: string; detail: string; tone: 'ai' | 'saved' | 'neutral' } {
  if (source.backend === 'bedrock') {
    const model = source.modelId ? source.modelId.replace(/^[a-z]{2}\.anthropic\./, '') : 'Claude';
    return { label: 'AI answer', detail: `${model} on AWS Bedrock`, tone: 'ai' };
  }
  switch (source.fallbackReason) {
    case 'disabled':
      return { label: 'Saved help', detail: 'AI is turned off (BEDROCK_ENABLED=false)', tone: 'saved' };
    case 'error':
      return { label: 'Saved help', detail: 'AI call failed; see the server log line [adminHelp]', tone: 'saved' };
    case 'empty':
      return { label: 'Saved help', detail: 'AI returned no text', tone: 'saved' };
    default:
      return { label: 'Standard reply', detail: 'No AI needed for this question', tone: 'neutral' };
  }
}

/**
 * Floating Admin Help chat on /admin pages.
 * Asks how-to questions about admin features; grounded via /api/admin/help-chat.
 */
export default function AdminHelpChat() {
  const pathname = usePathname() || '/admin';
  const { isPlatformSuperAdmin, tenantId, limitNavToRetail } = useAdminAccess();
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [answerSource, setAnswerSource] = useState<AnswerSource | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [chips, setChips] = useState<string[]>(() =>
    suggestedChipsForPath(pathname, isPlatformSuperAdmin),
  );
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setChips(suggestedChipsForPath(pathname, isPlatformSuperAdmin));
    setAnswer(null);
    setAnswerSource(null);
    setError(null);
  }, [pathname, isPlatformSuperAdmin]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 80);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(timer);
    };
  }, [open]);

  const runAsk = useCallback(
    async (raw: string) => {
      const q = raw.trim();
      if (!q || asking) return;
      setAsking(true);
      setError(null);
      setAnswer(null);
      setAnswerSource(null);
      setQuestion(q);
      try {
        const res = await fetch('/api/admin/help-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: q,
            pathname,
            tenantId: tenantId ?? null,
          }),
        });
        const body = (await res.json()) as {
          reply?: string;
          backend?: 'bedrock' | 'stub';
          fallbackReason?: 'disabled' | 'error' | 'empty' | null;
          modelId?: string | null;
          error?: string;
          suggestedChips?: string[];
        };
        if (!res.ok) {
          setError(body.error || `Help failed (HTTP ${res.status})`);
          return;
        }
        setAnswer(body.reply || 'No answer returned.');
        setAnswerSource({
          backend: body.backend === 'bedrock' ? 'bedrock' : 'stub',
          fallbackReason: body.fallbackReason ?? null,
          modelId: body.modelId ?? null,
        });
        if (Array.isArray(body.suggestedChips) && body.suggestedChips.length > 0) {
          setChips(body.suggestedChips);
        }
      } catch {
        setError('Help chat failed. Try again in a moment.');
      } finally {
        setAsking(false);
      }
    },
    [asking, pathname, tenantId],
  );

  if (limitNavToRetail) {
    return null;
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="admin-ai-launcher fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-[9000] flex items-center gap-3 rounded-2xl bg-gradient-to-r from-indigo-700 via-violet-700 to-blue-700 p-2 sm:py-2 sm:pl-2.5 sm:pr-5 text-sm sm:text-base font-semibold text-white border border-indigo-200/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 transition-all duration-200 motion-safe:hover:scale-105 cursor-pointer"
          aria-label="Open Adwiise Admin AI Help"
          title="Adwiise Admin AI Help"
          data-testid="admin-help-chat-launcher"
        >
          <AdminAiLavaIcon className="w-10 h-10" />
          <span className="hidden sm:inline tracking-wide">Adwiise Admin AI Help</span>
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-[9100] flex items-end justify-end p-2 sm:p-5 pointer-events-none"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-help-chat-title"
        >
          <button
            type="button"
            className="fixed inset-0 bg-indigo-950/25 pointer-events-auto sm:bg-indigo-950/15"
            aria-label="Close help chat backdrop"
            onClick={() => setOpen(false)}
          />
          <div className="relative z-10 pointer-events-auto flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border-2 border-indigo-300 bg-gradient-to-b from-indigo-50/40 via-white to-sky-50/40 shadow-2xl">
            {/* Title bar / toolbar */}
            <div className="flex items-center justify-between gap-3 border-b border-indigo-200/45 bg-gradient-to-r from-indigo-700 via-violet-700 to-blue-700 px-4 sm:px-5 py-3 text-white">
              <div className="flex items-center gap-3 min-w-0">
                <AdminAiLavaIcon className="w-10 h-10 sm:w-11 sm:h-11" thinking={asking} />
                <div className="min-w-0">
                  <h2
                    id="admin-help-chat-title"
                    className="text-base sm:text-lg font-bold leading-tight tracking-tight truncate text-white"
                  >
                    Adwiise Admin AI Help
                  </h2>
                  <p className="text-xs font-medium text-indigo-100/95 truncate">
                    Ask how to use this page · {pathname}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                {(answer || error) && (
                  <button
                    type="button"
                    onClick={() => {
                      setAnswer(null);
                      setAnswerSource(null);
                      setError(null);
                      setQuestion('');
                      inputRef.current?.focus();
                    }}
                    className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-semibold text-white/95 hover:bg-white/20 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                    title="Clear conversation"
                    aria-label="Clear conversation"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  className="rounded-lg p-1.5 text-white/90 hover:bg-white/15 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                  title="Close Adwiise Admin AI Help"
                  aria-label="Close admin help"
                  onClick={() => setOpen(false)}
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            <form
              className="flex flex-1 flex-col gap-3.5 overflow-y-auto p-4 sm:p-5"
              onSubmit={async (event) => {
                event.preventDefault();
                await runAsk(question);
              }}
            >
              <label className="block text-sm font-semibold text-slate-900">
                Your question
                <textarea
                  ref={inputRef}
                  rows={6}
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      void runAsk(question);
                    }
                  }}
                  className="mt-1.5 min-h-[10rem] w-full resize-y overflow-y-auto rounded-xl border-2 border-indigo-200 bg-white px-3.5 py-2.5 text-base font-normal leading-6 text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-300/60"
                  disabled={asking}
                  placeholder="Or tap a suggestion below"
                  autoComplete="off"
                />
                <span className="mt-1 block text-xs font-normal text-slate-600">
                  Enter to send · Shift+Enter for a new line
                </span>
              </label>

              <div className="flex flex-wrap gap-2">
                {chips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    className="rounded-xl border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 px-3 py-2 text-left text-xs sm:text-sm font-semibold text-indigo-900 shadow-sm transition-colors duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    disabled={asking}
                    onClick={() => runAsk(chip)}
                  >
                    {chip}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={asking || !question.trim()}
                className="w-full h-12 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 hover:from-indigo-700 hover:via-violet-700 hover:to-blue-700 px-4 text-sm font-bold text-white shadow-md transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {asking ? 'Asking…' : 'Ask'}
              </button>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border-2 border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800"
                >
                  {error}
                </p>
              )}
              {answer && (
                <div className="rounded-xl border-2 border-cyan-200 bg-white px-4 py-3 text-base font-normal leading-relaxed text-slate-900 shadow-sm whitespace-pre-wrap break-words">
                  {answer}
                </div>
              )}
              {answer && answerSource && (() => {
                const source = describeSource(answerSource);
                const toneClass =
                  source.tone === 'ai'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : source.tone === 'saved'
                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                      : 'border-indigo-200 bg-indigo-50 text-indigo-900';
                return (
                  <p
                    className={`flex flex-wrap items-center gap-x-2 rounded-xl border px-3 py-1.5 text-xs ${toneClass}`}
                    role="status"
                    data-testid="admin-help-answer-source"
                  >
                    <span className="font-bold">{source.label}</span>
                    <span>{source.detail}</span>
                  </p>
                );
              })()}
            </form>
          </div>
        </div>
      )}

      {asking && (
        <RetailBusyDialog
          titleId="admin-help-ask-title"
          title="Asking Adwiise Admin AI Help"
          message="Looking up how-to guidance for this page. This usually takes a few seconds."
        />
      )}
    </>
  );
}
