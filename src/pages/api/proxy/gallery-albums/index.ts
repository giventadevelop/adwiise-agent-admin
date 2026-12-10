import { createProxyHandler } from '@/lib/proxyHandler';

/** List gallery albums (GET only) — used by admin pickers and the facilities E2E suite. */
export default createProxyHandler({
  backendPath: '/api/gallery-albums',
  allowedMethods: ['GET'],
});
