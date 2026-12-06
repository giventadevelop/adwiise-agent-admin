import { createProxyHandler } from '@/lib/proxyHandler';

export default createProxyHandler({
  backendPath: '/api/facility-manual-payments',
  allowedMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
});
