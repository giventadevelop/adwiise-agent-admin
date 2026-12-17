import crypto from 'node:crypto';

const REPLAY_WINDOW_MS = 5 * 60_000; // 5 minutes

export const HUB_TIMESTAMP_HEADER = 'x-hub-timestamp';
export const HUB_SIGNATURE_HEADER = 'x-hub-signature';

function getSharedSecret(): string {
  return (
    process.env.SITE_CHAT_HUB_SECRET ||
    process.env.AMPLIFY_SITE_CHAT_HUB_SECRET ||
    process.env.CLERK_SECRET_KEY ||
    process.env.AMPLIFY_CLERK_SECRET_KEY ||
    ''
  ).trim();
}

export function computeSatelliteChatSignature(
  timestamp: string,
  rawBody: string,
  secret: string,
): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex');
}

export interface VerifySatelliteChatResult {
  ok: boolean;
  reason?: string;
}

/**
 * Verifies a short-lived HMAC-SHA256 signature sent by a satellite Next.js server
 * calling the hub's shared Bedrock proxy endpoint. The underlying secret is never
 * transmitted over the wire.
 */
export function verifySatelliteChatRequest(
  request: Request,
  rawBody: string,
): VerifySatelliteChatResult {
  const secret = getSharedSecret();
  if (!secret) {
    return { ok: false, reason: 'missing_hub_secret' };
  }

  const timestamp = request.headers.get(HUB_TIMESTAMP_HEADER)?.trim() || '';
  const signature = request.headers.get(HUB_SIGNATURE_HEADER)?.trim() || '';
  if (!timestamp || !signature) {
    return { ok: false, reason: 'missing_signature_headers' };
  }

  const tsMs = Number(timestamp);
  if (!Number.isFinite(tsMs) || Math.abs(Date.now() - tsMs) > REPLAY_WINDOW_MS) {
    return { ok: false, reason: 'expired_timestamp' };
  }

  const expected = computeSatelliteChatSignature(timestamp, rawBody, secret);
  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) {
    return { ok: false, reason: 'invalid_signature' };
  }

  if (!crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { ok: false, reason: 'invalid_signature' };
  }

  return { ok: true };
}
