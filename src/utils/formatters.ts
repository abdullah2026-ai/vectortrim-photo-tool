import type {
  AspectRatioConfig,
  CropRect,
  ExportFormat,
  RotationDegrees,
  SharedSizeSettings,
} from '../types/editor';

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null || Number.isNaN(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function stripExtension(filename: string): string {
  const clean = filename.trim();
  const lastDot = clean.lastIndexOf('.');
  if (lastDot <= 0) return clean || 'vectortrim-output';
  return clean.slice(0, lastDot);
}

export function sanitizeFilename(name: string): string {
  const stripped = name
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return stripped || 'vectortrim-output';
}

export function getExtensionForFormat(format: ExportFormat): string {
  switch (format) {
    case 'svg':
      return 'svg';
    case 'png':
      return 'png';
    case 'jpg':
      return 'jpg';
    case 'webp':
      return 'webp';
    case 'ico':
      return 'ico';
  }
}

export function getMimeForFormat(format: ExportFormat): string {
  switch (format) {
    case 'svg':
      return 'image/svg+xml';
    case 'png':
      return 'image/png';
    case 'jpg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
    case 'ico':
      return 'image/x-icon';
  }
}

export function getRotatedDimensions(
  naturalWidth: number,
  naturalHeight: number,
  rotation: RotationDegrees,
): {width: number; height: number} {
  if (rotation === 90 || rotation === 270) {
    return {width: naturalHeight, height: naturalWidth};
  }
  return {width: naturalWidth, height: naturalHeight};
}

export function getAspectRatioValue(config: AspectRatioConfig): number | null {
  switch (config.preset) {
    case 'free':
      return null;
    case '1:1':
      return 1;
    case '16:9':
      return 16 / 9;
    case '4:3':
      return 4 / 3;
    case '3:2':
      return 3 / 2;
    case '9:16':
      return 9 / 16;
    case 'custom': {
      const w = Math.max(0.01, Number(config.customW) || 1);
      const h = Math.max(0.01, Number(config.customH) || 1);
      return w / h;
    }
  }
}

export function computeOutputDimensions(
  crop: CropRect,
  sizeSettings: SharedSizeSettings,
  format: ExportFormat,
): {width: number; height: number} {
  const cropW = Math.max(1, Math.round(crop.width));
  const cropH = Math.max(1, Math.round(crop.height));

  let width = cropW;
  let height = cropH;

  switch (sizeSettings.mode) {
    case 'original':
      width = cropW;
      height = cropH;
      break;
    case 'percentage': {
      const factor = Math.max(5, Math.min(400, sizeSettings.percentage)) / 100;
      width = Math.max(1, Math.round(cropW * factor));
      height = Math.max(1, Math.round(cropH * factor));
      break;
    }
    case '2x':
      width = Math.max(1, Math.round(cropW * 2));
      height = Math.max(1, Math.round(cropH * 2));
      break;
    case 'icon': {
      const iconDim = Math.max(16, Math.min(512, Math.round(sizeSettings.iconSize || 64)));
      width = iconDim;
      height = iconDim;
      break;
    }
    case 'custom':
      width = Math.max(1, Math.min(8192, Math.round(sizeSettings.customWidth || cropW)));
      height = Math.max(1, Math.min(8192, Math.round(sizeSettings.customHeight || cropH)));
      break;
  }

  // Standard ICO spec supports up to 256x256 per directory entry
  if (format === 'ico') {
    const maxIco = 256;
    if (width > maxIco || height > maxIco) {
      const ratio = Math.min(maxIco / width, maxIco / height);
      width = Math.max(16, Math.round(width * ratio));
      height = Math.max(16, Math.round(height * ratio));
    }
  }

  return {width, height};
}

/**
 * Fits a crop rectangle around the current center to satisfy a locked aspect ratio
 * while remaining completely inside [0..boundsW, 0..boundsH].
 */
export function fitCropToAspectRatio(
  current: CropRect,
  boundsW: number,
  boundsH: number,
  ratio: number,
): CropRect {
  const cx = current.x + current.width / 2;
  const cy = current.y + current.height / 2;

  let newW = current.width;
  let newH = newW / ratio;

  if (newH > boundsH) {
    newH = boundsH;
    newW = newH * ratio;
  }
  if (newW > boundsW) {
    newW = boundsW;
    newH = newW / ratio;
  }

  let x = cx - newW / 2;
  let y = cy - newH / 2;
  x = Math.max(0, Math.min(boundsW - newW, x));
  y = Math.max(0, Math.min(boundsH - newH, y));

  return {
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
    width: Math.max(8, Math.round(newW * 100) / 100),
    height: Math.max(8, Math.round(newH * 100) / 100),
  };
}
