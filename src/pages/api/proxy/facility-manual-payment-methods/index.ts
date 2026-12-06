import { createProxyHandler } from '@/lib/proxyHandler';

export default createProxyHandler({
  backendPath: '/api/facility-manual-payment-methods',
  allowedMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
});
