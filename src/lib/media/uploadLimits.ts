// Canonical product upload limits for every admin + public media flow.
//
// Keep in sync with the backend's MediaUploadLimits (adwiise-agent-service,
// com.adwiiseagent.service.storage.MediaUploadLimits). Files above STAGE_THRESHOLD_BYTES are
// staged browser -> S3 first (stageFileIfLarge / uploadEventMediaDirect), so these limits are not
// bounded by Next/Amplify request bodies. Videos must always use S3 staging.

const MB = 1024 * 1024;
const GB = 1024 * MB;

/** Files above this size skip the web app and go straight to S3 (Amplify's body cap is ~6 MB). */
export const STAGE_THRESHOLD_BYTES = 4 * MB;

/** Still images (PNG/JPG/JPEG/GIF/WEBP...), including 8K stills. */
export const IMAGE_MAX_BYTES = 240 * MB;
/** Videos (always staged to S3; well under S3's 5 GB single PUT limit). */
export const VIDEO_MAX_BYTES = 2.5 * GB;
/** Documents and any other file type through the direct-upload flow. */
export const OTHER_MAX_BYTES = IMAGE_MAX_BYTES;

export const IMAGE_MAX_LABEL = '240MB';
export const VIDEO_MAX_LABEL = '2.5GB';

/** Standard client error for an image over the limit (matches the backend message). */
export const IMAGE_TOO_LARGE_MESSAGE = `File size must be less than ${IMAGE_MAX_LABEL}`;

export function isVideoType(contentType: string | undefined | null): boolean {
  return (contentType || '').toLowerCase().startsWith('video/');
}

/** Max bytes for a file of this content type: videos 2.5GB, everything else 240MB. */
export function maxUploadBytesFor(contentType: string | undefined | null): number {
  return isVideoType(contentType) ? VIDEO_MAX_BYTES : OTHER_MAX_BYTES;
}

export function isImageTooLarge(file: { size: number }): boolean {
  return file.size > IMAGE_MAX_BYTES;
}

export function formatBytesLabel(bytes: number): string {
  if (bytes >= GB) {
    const gb = bytes / GB;
    return `${Number.isInteger(gb) ? gb : gb.toFixed(1)} GB`;
  }
  if (bytes >= MB) return `${(bytes / MB).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} bytes`;
}
