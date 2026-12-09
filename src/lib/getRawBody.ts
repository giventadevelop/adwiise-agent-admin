import { NextApiRequest } from 'next';

export async function getRawBody(req: NextApiRequest): Promise<Buffer> {
  // Empty body or already-consumed stream: do not attach listeners (would hang until timeout).
  const contentLength = req.headers['content-length'];
  if (contentLength === '0') {
    return Buffer.alloc(0);
  }
  const anyReq = req as any;
  // Only a stream that already emitted 'end' has been consumed. Do NOT test `req.complete`: it is
  // true as soon as Node has *received* the whole message, which is common for small bodies (e.g. a
  // multipart form carrying only a `__staged__.file` S3 reference). Treating that as "consumed"
  // forwarded an empty multipart body and Spring failed with UT000036 "Connection terminated
  // parsing multipart data".
  if (anyReq.readableEnded === true) {
    return Buffer.alloc(0);
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
