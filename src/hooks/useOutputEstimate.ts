import {useEffect, useRef, useState} from 'react';
import type {
  CropRect,
  ExportSettings,
  LoadedImageAsset,
  OutputEstimate,
  RotationDegrees,
  SharedSizeSettings,
} from '../types/editor';
import {generateOutputBlob} from '../utils/exportDispatcher';
import {computeOutputDimensions} from '../utils/formatters';

const EMPTY_ESTIMATE: OutputEstimate = {
  width: 0,
  height: 0,
  byteSize: null,
  blob: null,
  blobUrl: null,
  isEstimating: false,
  error: null,
  isTrueVector: false,
};

/**
 * Computes debounced live output dimensions, real encoded Blob, byte size, and managed preview URL.
 * Always revokes superseded Object URLs immediately to prevent memory leaks.
 */
export function useOutputEstimate(params: {
  asset: LoadedImageAsset | null;
  crop: CropRect;
  rotation: RotationDegrees;
  flipped: boolean;
  sizeSettings: SharedSizeSettings;
  exportSettings: ExportSettings;
  isDragging: boolean;
}): OutputEstimate {
  const {asset, crop, rotation, flipped, sizeSettings, exportSettings, isDragging} = params;
  const [estimate, setEstimate] = useState<OutputEstimate>(EMPTY_ESTIMATE);
  const currentUrlRef = useRef<string | null>(null);
  const requestSeqRef = useRef(0);

  // Clean up any active Object URL on unmount
  useEffect(() => {
    return () => {
      if (currentUrlRef.current) {
        URL.revokeObjectURL(currentUrlRef.current);
        currentUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!asset) {
      if (currentUrlRef.current) {
        URL.revokeObjectURL(currentUrlRef.current);
        currentUrlRef.current = null;
      }
      setEstimate(EMPTY_ESTIMATE);
      return;
    }

    const effectiveFormat =
      exportSettings.format === 'svg' && !asset.isSvg ? 'png' : exportSettings.format;
    const dims = computeOutputDimensions(crop, sizeSettings, effectiveFormat);

    // Update dimensions immediately while avoiding heavy re-encoding during active pointer drag
    if (isDragging) {
      setEstimate((prev) => ({
        ...prev,
        width: dims.width,
        height: dims.height,
        isEstimating: true,
        isTrueVector: effectiveFormat === 'svg' && asset.isSvg,
      }));
      return;
    }

    const seq = ++requestSeqRef.current;
    setEstimate((prev) => ({
      ...prev,
      width: dims.width,
      height: dims.height,
      isEstimating: true,
      error: null,
      isTrueVector: effectiveFormat === 'svg' && asset.isSvg,
    }));

    const timer = window.setTimeout(async () => {
      try {
        const result = await generateOutputBlob({
          asset,
          crop,
          rotation,
          flipped,
          sizeSettings,
          exportSettings,
        });

        if (seq !== requestSeqRef.current) {
          return;
        }

        const nextUrl = URL.createObjectURL(result.blob);
        if (currentUrlRef.current) {
          URL.revokeObjectURL(currentUrlRef.current);
        }
        currentUrlRef.current = nextUrl;

        setEstimate({
          width: result.width,
          height: result.height,
          byteSize: result.blob.size,
          blob: result.blob,
          blobUrl: nextUrl,
          isEstimating: false,
          error: null,
          isTrueVector: result.isTrueVector,
        });
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        setEstimate((prev) => ({
          ...prev,
          isEstimating: false,
          error: err instanceof Error ? err.message : 'Unable to process output image.',
        }));
      }
    }, asset.fileSize > 2 * 1024 * 1024 ? 450 : 220);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    asset,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    rotation,
    flipped,
    sizeSettings.mode,
    sizeSettings.percentage,
    sizeSettings.iconSize,
    sizeSettings.customWidth,
    sizeSettings.customHeight,
    exportSettings.format,
    exportSettings.quality,
    exportSettings.svgOptimize,
    exportSettings.transparentBackground,
    exportSettings.jpgBackgroundColor,
    isDragging,
  ]);

  return estimate;
}
