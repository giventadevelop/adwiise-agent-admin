import type { NextApiRequest, NextApiResponse } from 'next';
import { getCachedApiJwt, generateApiJwt } from '@/lib/api/jwt';
import { getTenantIdOptional } from '@/lib/env';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    if (!API_BASE_URL) {
      res.status(500).json({ error: "API base URL not configured" });
      return;
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', ['POST']);
      res.status(405).end(`Method ${req.method} Not Allowed`);
      return;
    }

    // Get JWT token
    let token = await getCachedApiJwt();
    if (!token) {
      token = await generateApiJwt();
    }

    // Construct the backend API URL
    const apiUrl = `${API_BASE_URL}/api/event-medias/upload-multiple`;

    // Use node-fetch for proper multipart form handling
    const fetch = (await import("node-fetch")).default;

    // Copy headers from request, but sanitize them
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
    };
    // Prefer the caller's tenant (the event's tenant on admin record pages), like proxyHandler does.
    const callerTenantRaw = req.headers['x-tenant-id'];
    const callerTenant = (Array.isArray(callerTenantRaw) ? callerTenantRaw[0] : callerTenantRaw)?.trim();
    const tid = callerTenant || getTenantIdOptional();
    if (tid) headers['X-Tenant-ID'] = tid;

    // Only copy content-type and content-length if they exist
    if (req.headers['content-type']) {
      headers['content-type'] = req.headers['content-type'];
    }
    if (req.headers['content-length']) {
      headers['content-length'] = req.headers['content-length'];
    }

    // Forward the request to the backend
    const apiRes = await fetch(apiUrl, {
      method: 'POST',
      headers: headers,
      body: req, // Forward the raw request stream
      duplex: 'half', // Required for streaming body in Node.js fetch
    });

    // Check response status and handle accordingly
    if (apiRes.status >= 200 && apiRes.status < 300) {
      // Success - pipe the response
      console.log('✅ Proxy: Backend upload successful - HTTP status:', apiRes.status);
      res.status(apiRes.status);

      // Copy response headers
      for (const [key, value] of Object.entries(apiRes.headers.raw())) {
        if (key.toLowerCase() !== 'content-encoding' && key.toLowerCase() !== 'transfer-encoding') {
          res.setHeader(key, value);
        }
      }

      apiRes.body.pipe(res);
    } else {
      // Error - return structured error response
      console.error('❌ Proxy: Backend upload failed - HTTP status:', apiRes.status);

      // Drain the error response to prevent processing
      try {
        // For node-fetch, we need to consume the body differently
        if (apiRes.body && typeof apiRes.body.destroy === 'function') {
          apiRes.body.destroy();
        } else if (apiRes.body && typeof apiRes.body.cancel === 'function') {
          apiRes.body.cancel();
        }
      } catch (drainError) {
        console.warn('Warning: Could not drain error response body:', drainError);
      }

      res.status(apiRes.status >= 400 ? apiRes.status : 500);
      res.setHeader('Content-Type', 'application/json');
      res.json({
        error: 'Upload failed',
        status: apiRes.status,
        message: `Upload operation failed with HTTP status ${apiRes.status}`,
        success: false
      });
    }
  } catch (err) {
    console.error('Proxy error:', err);
    res.status(500).json({ error: 'Internal server error', details: String(err) });
  }
}