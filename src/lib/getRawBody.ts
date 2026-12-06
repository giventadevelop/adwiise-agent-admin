import { NextApiRequest } from 'next';

export async function getRawBody(req: NextApiRequest): Promise<Buffer> {
  // Empty body or already-consumed stream: do not attach listeners (would hang until timeout).
  const contentLength = req.headers['content-length'];
  if (contentLength === '0') {
    return Buffer.alloc(0);
  }
  const anyReq = req as any;
  if (anyReq.readableEnded === true || anyReq.complete === true) {
    return Buffer.alloc(0);
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
