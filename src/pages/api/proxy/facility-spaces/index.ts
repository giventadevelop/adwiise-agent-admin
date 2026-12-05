import { createProxyHandler } from '@/lib/proxyHandler';

export default createProxyHandler({
  backendPath: '/api/facility-spaces',
  allowedMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
});
