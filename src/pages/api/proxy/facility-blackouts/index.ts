import { createProxyHandler } from '@/lib/proxyHandler';

export default createProxyHandler({
  backendPath: '/api/facility-blackouts',
  allowedMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
});
