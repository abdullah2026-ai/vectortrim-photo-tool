import type {
  CropRect,
  ExportFormat,
  ExportSettings,
  LoadedImageAsset,
  RotationDegrees,
  SharedSizeSettings,
} from '../types/editor';
import {
  computeOutputDimensions,
  getExtensionForFormat,
  sanitizeFilename,
} from './formatters';
import {exportRasterImage} from './rasterProcessor';
import {cropSvgVector} from './svgProcessor';

export interface ProcessedOutput {
  blob: Blob;
  width: number;
  height: number;
  isTrueVector: boolean;
}

/**
 * Strictly separates SVG-to-vector processing from SVG-to-raster and raster-to-raster processing.
 * SVG output NEVER goes through a raster canvas.
 */
export async function generateOutputBlob(params: {
  asset: LoadedImageAsset;
  crop: CropRect;
  rotation: RotationDegrees;
  sizeSettings: SharedSizeSettings;
  exportSettings: ExportSettings;
}): Promise<ProcessedOutput> {
  const {asset, crop, rotation, sizeSettings, exportSettings} = params;
  const format: ExportFormat =
    exportSettings.format === 'svg' && !asset.isSvg ? 'png' : exportSettings.format;

  const {width, height} = computeOutputDimensions(crop, sizeSettings, format);

  if (format === 'svg' && asset.isSvg && asset.sanitizedSvg) {
    const svgBlob = cropSvgVector({
      sanitizedSvg: asset.sanitizedSvg,
      naturalWidth: asset.naturalWidth,
      naturalHeight: asset.naturalHeight,
      crop,
      rotation,
      targetWidth: width,
      targetHeight: height,
      optimize: exportSettings.svgOptimize,
    });
    return {
      blob: svgBlob,
      width,
      height,
      isTrueVector: true,
    };
  }

  const rasterFormat: Exclude<ExportFormat, 'svg'> = format === 'svg' ? 'png' : format;
  const rasterBlob = await exportRasterImage({
    asset,
    crop,
    rotation,
    targetWidth: width,
    targetHeight: height,
    format: rasterFormat,
    quality: exportSettings.quality,
    transparentBackground: exportSettings.transparentBackground,
    jpgBackgroundColor: exportSettings.jpgBackgroundColor,
  });

  return {
    blob: rasterBlob,
    width,
    height,
    isTrueVector: false,
  };
}

export function triggerBlobDownload(blob: Blob, filename: string, format: ExportFormat): void {
  const safeBase = sanitizeFilename(filename);
  const ext = getExtensionForFormat(format);
  const fullName = safeBase.toLowerCase().endsWith(`.${ext}`) ? safeBase : `${safeBase}.${ext}`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fullName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Revoke object URL after browser initiates download
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}
