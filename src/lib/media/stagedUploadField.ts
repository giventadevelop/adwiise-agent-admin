// Shared (server + client) helpers for files that were uploaded straight to S3.
//
// Amplify rejects request bodies above ~6 MB (HTTP 413), including Server Action calls, so the
// browser uploads large files to S3 first (see directMediaUpload.ts) and passes a small
// StagedFileRef instead of the File. The backend's multipart resolver turns the form field
// `__staged__.<name>` back into the uploaded file for every upload endpoint.

export interface StagedFileRef {
  __stagedUpload: true;
  key: string;
  fileName: string;
  contentType: string;
  size: number;
}

export type UploadFileInput = File | Blob | StagedFileRef;

export const STAGED_FIELD_PREFIX = '__staged__.';

export function isStagedFileRef(value: unknown): value is StagedFileRef {
  return (
    !!value &&
    typeof value === 'object' &&
    (value as StagedFileRef).__stagedUpload === true &&
    typeof (value as StagedFileRef).key === 'string'
  );
}

/** Append a file (or a reference to a file already in S3) to an outgoing multipart form. */
export function appendUploadFile(formData: FormData, name: string, file: UploadFileInput, fileName?: string): void {
  if (isStagedFileRef(file)) {
    formData.append(
      `${STAGED_FIELD_PREFIX}${name}`,
      JSON.stringify({ key: file.key, fileName: file.fileName, contentType: file.contentType }),
    );
    return;
  }
  if (fileName) {
    formData.append(name, file, fileName);
  } else {
    formData.append(name, file);
  }
}

export function uploadFileName(file: UploadFileInput, fallback = 'upload'): string {
  if (isStagedFileRef(file)) return file.fileName || fallback;
  return (file as File).name || fallback;
}

export function uploadFileType(file: UploadFileInput): string {
  if (isStagedFileRef(file)) return file.contentType;
  return file.type || 'application/octet-stream';
}

export function uploadFileSize(file: UploadFileInput): number {
  return isStagedFileRef(file) ? file.size : file.size;
}
