import { NextResponse } from 'next/server';
import {
  getAdminHelpBedrockSettings,
  invokeSharedBedrockText,
} from '@/lib/adminHelp/bedrock';
import { verifySatelliteChatRequest } from '@/lib/satelliteChatAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_SYSTEM_CHARS = 4_000;
const MAX_USER_TEXT_CHARS = 30_000;
const MAX_TOKENS_CAP = 1_200;
const MIN_TOKENS = 100;

const RATE_WINDOW_MS = 60_000;
const MAX_PER_TENANT_PER_MIN = 60;
const tenantBuckets = new Map<string, number[]>();

function checkTenantRateLimit(tenantKey: string): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  const key = (tenantKey || 'unknown').slice(0, 100);
  const fresh = (tenantBuckets.get(key) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (fresh.length >= MAX_PER_TENANT_PER_MIN) {
    const retryAfter = Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - fresh[0])) / 1000));
    tenantBuckets.set(key, fresh);
    return { allowed: false, retryAfter };
  }
  fresh.push(now);
  tenantBuckets.set(key, fresh);
  return { allowed: true, retryAfter: 0 };
}

interface SiteChatLlmBody {
  system?: unknown;
  userText?: unknown;
  maxTokens?: unknown;
  tenantId?: unknown;
}

/**
 * POST /api/public/site-chat-llm
 *
 * Shared AWS Bedrock completion proxy for satellite frontends (e.g. mosc-temp).
 * Authenticated via short-lived HMAC-SHA256 (SITE_CHAT_HUB_SECRET or shared CLERK_SECRET_KEY)
 * so satellites require zero Bedrock IAM roles or BEDROCK_* env vars.
 */
export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const auth = verifySatelliteChatRequest(request, rawBody);
    if (!auth.ok) {
      console.warn(`[site-chat-llm] Rejected unauthorized request: ${auth.reason}`);
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let body: SiteChatLlmBody = {};
    try {
      body = (rawBody ? JSON.parse(rawBody) : {}) as SiteChatLlmBody;
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const system = typeof body.system === 'string' ? body.system.trim() : '';
    const userText = typeof body.userText === 'string' ? body.userText.trim() : '';
    if (!system || !userText) {
      return NextResponse.json({ error: 'system and userText are required' }, { status: 400 });
    }
    if (system.length > MAX_SYSTEM_CHARS) {
      return NextResponse.json(
        { error: `system exceeds ${MAX_SYSTEM_CHARS} characters` },
        { status: 400 },
      );
    }
    if (userText.length > MAX_USER_TEXT_CHARS) {
      return NextResponse.json(
        { error: `userText exceeds ${MAX_USER_TEXT_CHARS} characters` },
        { status: 400 },
      );
    }

    const tenantId =
      (typeof body.tenantId === 'string' && body.tenantId.trim()) ||
      request.headers.get('x-tenant-id')?.trim() ||
      'unknown';

    const rate = checkTenantRateLimit(tenantId);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded', fallbackReason: 'rate_limited' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfter) } },
      );
    }

    const settings = getAdminHelpBedrockSettings();
    if (!settings.enabled) {
      return NextResponse.json(
        { error: 'Bedrock is disabled on the hub', fallbackReason: 'disabled' },
        { status: 503 },
      );
    }

    const requestedMax = typeof body.maxTokens === 'number' ? body.maxTokens : MAX_TOKENS_CAP;
    const maxTokens = Math.max(MIN_TOKENS, Math.min(MAX_TOKENS_CAP, Math.floor(requestedMax)));

    try {
      const { reply, modelId } = await invokeSharedBedrockText({
        system,
        userText,
        maxTokens,
        settings,
      });
      return NextResponse.json({ reply, modelId });
    } catch (err) {
      const e = err as { name?: string; message?: string };
      console.error(
        `[site-chat-llm] Bedrock invoke failed for tenant=${tenantId} (model=${settings.modelId}, region=${settings.region}): ${e?.name ?? 'Error'}: ${e?.message ?? String(err)}`,
      );
      return NextResponse.json(
        { error: 'Bedrock invocation failed', fallbackReason: 'error' },
        { status: 502 },
      );
    }
  } catch (error) {
    console.error('[site-chat-llm] Unexpected error:', error);
    return NextResponse.json(
      { error: 'Internal server error', fallbackReason: 'error' },
      { status: 500 },
    );
  }
}
