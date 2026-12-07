import { createProxyHandler } from '@/lib/proxyHandler';

// JSON-only routes (presign / complete) for direct-to-S3 media uploads.
// Unlike the event-medias catch-all, keep Next's bodyParser ON: with it off, the raw body
// stream is already consumed on Amplify and the proxy would forward {} (tenantrequired 400).
export const config = {
  api: {
    bodyParser: { sizeLimit: '1mb' },
  },
};

export default createProxyHandler({
  backendPath: '/api/event-medias/direct-upload',
  allowedMethods: ['POST'],
});
