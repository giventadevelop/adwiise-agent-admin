// Direct browser-to-S3 media upload.
//
// The hub runs on AWS Amplify, whose server routes reject request bodies above roughly 6 MB
// with HTTP 413, so large files cannot go through /api/proxy/event-medias/upload-multiple.
// Instead each file is PUT straight to S3 with a short-lived presigned URL from the backend,
// then the backend creates the media rows (POST /direct-upload/complete). Only small JSON
// requests pass through the web app.

export const DIRECT_UPLOAD_MAX_VIDEO_BYTES = 400 * 1024 * 1024;
export const DIRECT_UPLOAD_MAX_OTHER_BYTES = 200 * 1024 * 1024;

const MB = 1024 * 1024;

export function directUploadMaxBytes(contentType: string | undefined | null): number {
  return (contentType || '').toLowerCase().startsWith('video/')
    ? DIRECT_UPLOAD_MAX_VIDEO_BYTES
    : DIRECT_UPLOAD_MAX_OTHER_BYTES;
}

export function formatFileSize(bytes: number): string {
  if (bytes >= MB) return `${(bytes / MB).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} bytes`;
}

/** Returns a user-facing message when any file is over its limit, otherwise null. */
export function findOversizeFilesMessage(files: File[]): string | null {
  const tooBig = files.filter((f) => f.size > directUploadMaxBytes(f.type));
  if (tooBig.length === 0) return null;
  const list = tooBig
    .map((f) => `${f.name} (${formatFileSize(f.size)}, limit ${formatFileSize(directUploadMaxBytes(f.type))})`)
    .join(', ');
  return `These files are too large to upload: ${list}. Videos can be up to 400 MB; images and documents up to 200 MB.`;
}

export interface DirectUploadFields {
  tenantId: string;
  eventId?: number | string | null;
  upLoadedById?: number | null;
  executiveTeamMemberID?: number | null;
  isPublic?: boolean;
  eventFlyer?: boolean;
  isEventManagementOfficialDocument?: boolean;
  isHeroImage?: boolean;
  isActiveHeroImage?: boolean;
  isTeamMemberProfileImage?: boolean;
  isHomePageHeroImage?: boolean;
  isFeaturedEventImage?: boolean;
  isLiveEventImage?: boolean;
  isAgendaFlyer?: boolean;
  startDisplayingFromDate?: string | null;
}

export interface DirectUploadProgress {
  fileIndex: number;
  fileCount: number;
  fileName: string;
  /** 0-100 across all files, by bytes. */
  overallPercent: number;
  phase: 'uploading' | 'saving';
}

const PROXY_BASE = '/api/proxy/event-medias/direct-upload';

/** Pull a readable message out of a backend/proxy error response. */
async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  if (res.status === 413) {
    return 'The request was too large for the server. Please refresh the page and try again.';
  }
  let text = '';
  try {
    text = await res.text();
  } catch {
    /* ignore */
  }
  if (text) {
    try {
      const json = JSON.parse(text);
      const msg = json?.detail || json?.title || json?.message || json?.error;
      if (typeof msg === 'string' && msg.trim()) return msg;
    } catch {
      if (text.length < 300) return text;
    }
  }
  return `${fallback} (HTTP ${res.status})`;
}

function putToS3(
  url: string,
  file: File,
  contentType: string,
  onProgress: (loaded: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(file.size);
        resolve();
      } else {
        reject(new Error(`Storage upload of ${file.name} failed (HTTP ${xhr.status}).`));
      }
    };
    xhr.onerror = () =>
      reject(
        new Error(
          `Storage upload of ${file.name} was blocked or lost its connection. Check your connection and try again.`,
        ),
      );
    xhr.send(file);
  });
}

/**
 * Upload files straight to S3, then register them as event media.
 * Every file gets the same title/description, like the existing upload form.
 */
export async function uploadEventMediaDirect<T = unknown>(params: {
  files: File[];
  title: string;
  description?: string;
  fields: DirectUploadFields;
  onProgress?: (p: DirectUploadProgress) => void;
}): Promise<T[]> {
  const { files, title, description, fields, onProgress } = params;
  const oversize = findOversizeFilesMessage(files);
  if (oversize) throw new Error(oversize);

  const totalBytes = files.reduce((sum, f) => sum + f.size, 0) || 1;
  let doneBytes = 0;
  const headers = { 'Content-Type': 'application/json', 'X-Tenant-ID': fields.tenantId };
  const staged: Array<{ stagingKey: string; fileName: string; contentType: string; title: string; description: string }> = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const report = (loaded: number) =>
      onProgress?.({
        fileIndex: i,
        fileCount: files.length,
        fileName: file.name,
        overallPercent: Math.min(99, Math.round(((doneBytes + loaded) / totalBytes) * 100)),
        phase: 'uploading',
      });
    report(0);

    const presignRes = await fetch(`${PROXY_BASE}/presign`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        tenantId: fields.tenantId,
        eventId: fields.eventId ? Number(fields.eventId) : null,
        fileName: file.name,
        contentType: file.type || 'application/octet-stream',
        fileSize: file.size,
      }),
    });
    if (!presignRes.ok) {
      throw new Error(await readErrorMessage(presignRes, `Could not start the upload of ${file.name}`));
    }
    const target = (await presignRes.json()) as { uploadUrl: string; stagingKey: string; contentType: string };

    await putToS3(target.uploadUrl, file, target.contentType, report);
    doneBytes += file.size;

    staged.push({
      stagingKey: target.stagingKey,
      fileName: file.name,
      contentType: target.contentType,
      title,
      description: description || '',
    });
  }

  onProgress?.({
    fileIndex: files.length - 1,
    fileCount: files.length,
    fileName: files[files.length - 1]?.name ?? '',
    overallPercent: 99,
    phase: 'saving',
  });

  const completeRes = await fetch(`${PROXY_BASE}/complete`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      ...fields,
      eventId: fields.eventId ? Number(fields.eventId) : null,
      startDisplayingFromDate: fields.startDisplayingFromDate || null,
      files: staged,
    }),
  });
  if (!completeRes.ok) {
    throw new Error(await readErrorMessage(completeRes, 'The files were uploaded but could not be saved'));
  }
  const result = await completeRes.json();
  return Array.isArray(result) ? (result as T[]) : [];
}
