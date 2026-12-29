import {sanitizeFilename} from './formatters';

const MIME_BY_EXTENSION: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  ico: 'image/x-icon',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  mp4: 'video/mp4',
  pdf: 'application/pdf',
  zip: 'application/zip',
  txt: 'text/plain',
  srt: 'application/x-subrip',
};

/** Names a result; the extension is added once, whatever the user typed. */
export function toFile(blob: Blob, name: string, extension: string): File {
  const base = sanitizeFilename(name);
  const fullName = base.toLowerCase().endsWith(`.${extension}`) ? base : `${base}.${extension}`;
  return new File([blob], fullName, {type: MIME_BY_EXTENSION[extension] ?? blob.type});
}

export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoke after the browser has started the download
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Whether this browser's share menu accepts files of this kind (needs HTTPS or localhost). */
export function canShareExtension(extension: string): boolean {
  try {
    return navigator.canShare?.({files: [toFile(new Blob(['x']), 'test', extension)]}) === true;
  } catch {
    return false;
  }
}
