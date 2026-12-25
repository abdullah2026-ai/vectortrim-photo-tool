import type {
  CropRect,
  ExportFormat,
  ExportSettings,
  LoadedImageAsset,
  RotationDegrees,
  SharedSizeSettings,
} from '../types/editor';
import {computeOutputDimensions} from './formatters';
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
  flipped: boolean;
  sizeSettings: SharedSizeSettings;
  exportSettings: ExportSettings;
}): Promise<ProcessedOutput> {
  const {asset, crop, rotation, flipped, sizeSettings, exportSettings} = params;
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
      flipped,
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
    flipped,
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

/** Converts a whole image with no crop, optionally limiting its longest side. Never enlarges. */
export function convertWholeImage(
  asset: LoadedImageAsset,
  format: Exclude<ExportFormat, 'svg' | 'ico'>,
  quality: number,
  maxSide = Infinity,
): Promise<ProcessedOutput> {
  const {naturalWidth: width, naturalHeight: height} = asset;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return generateOutputBlob({
    asset,
    crop: {x: 0, y: 0, width, height},
    rotation: 0,
    flipped: false,
    sizeSettings: {
      mode: 'custom',
      percentage: 100,
      iconSize: 64,
      customWidth: width * scale,
      customHeight: height * scale,
      lockAspectRatio: true,
    },
    exportSettings: {
      format,
      quality,
      svgOptimize: false,
      transparentBackground: true,
      jpgBackgroundColor: '#FFFFFF',
      filename: '',
    },
  });
}
