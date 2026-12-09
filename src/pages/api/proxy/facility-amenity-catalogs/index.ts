import { createProxyHandler } from '@/lib/proxyHandler';

export default createProxyHandler({
  backendPath: '/api/facility-amenity-catalogs',
  allowedMethods: ['GET'],
});
