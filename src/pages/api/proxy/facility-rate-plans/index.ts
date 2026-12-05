import { createProxyHandler } from '@/lib/proxyHandler';

export default createProxyHandler({
  backendPath: '/api/facility-rate-plans',
  allowedMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
});
