import type {CropRect, ExportFormat, LoadedImageAsset, RotationDegrees} from '../types/editor';
import type {RasterWorkerRequest, RasterWorkerResponse} from '../workers/rasterWorker';
import {buildIcoBlob} from './icoEncoder';

let workerInstance: Worker | null = null;
let workerUnavailable = false;
let nextRequestId = 1;
const pendingJobs = new Map<
  number,
  {resolve: (blob: Blob) => void; reject: (err: Error) => void}
>();

function getRasterWorker(): Worker | null {
  if (workerUnavailable || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') {
    return null;
  }
  if (!workerInstance) {
    try {
      workerInstance = new Worker(new URL('../workers/rasterWorker.ts', import.meta.url), {
        type: 'module',
      });
      workerInstance.onmessage = (e: MessageEvent<RasterWorkerResponse>) => {
        const job = pendingJobs.get(e.data.id);
        if (!job) return;
        pendingJobs.delete(e.data.id);
        if (e.data.ok && e.data.blob) {
          job.resolve(e.data.blob);
        } else {
          job.reject(new Error(e.data.error || 'Worker failed'));
        }
      };
      workerInstance.onerror = () => {
        workerUnavailable = true;
        for (const [, job] of pendingJobs) {
          job.reject(new Error('Worker encountered an error'));
        }
        pendingJobs.clear();
        workerInstance?.terminate();
        workerInstance = null;
      };
    } catch {
      workerUnavailable = true;
      return null;
    }
  }
  return workerInstance;
}

export function loadHtmlImage(srcUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image for canvas rendering.'));
    img.src = srcUrl;
  });
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error(`Browser failed to encode ${mimeType}.`));
      },
      mimeType,
      quality,
    );
  });
}

export interface RasterExportOptions {
  asset: LoadedImageAsset;
  crop: CropRect;
  rotation: RotationDegrees;
  flipped: boolean;
  targetWidth: number;
  targetHeight: number;
  format: Exclude<ExportFormat, 'svg'>;
  quality: number;
  transparentBackground: boolean;
  jpgBackgroundColor: string;
}

/**
 * Separate Raster & SVG-to-Raster processing pipeline.
 * Uses OffscreenCanvas Web Worker for large raster assets when supported,
 * and falls back seamlessly to high-precision main-thread HTMLCanvasElement (also required for SVG-to-raster).
 */
export async function exportRasterImage(options: RasterExportOptions): Promise<Blob> {
  const {
    asset,
    crop,
    rotation,
    flipped,
    targetWidth,
    targetHeight,
    format,
    quality,
    transparentBackground,
    jpgBackgroundColor,
  } = options;

  // Offload non-SVG raster images to Web Worker when available for smooth UI responsiveness
  if (!asset.isSvg) {
    const worker = getRasterWorker();
    if (worker) {
      try {
        const id = nextRequestId++;
        const blob = await new Promise<Blob>((resolve, reject) => {
          pendingJobs.set(id, {resolve, reject});
          const payload: RasterWorkerRequest = {
            id,
            blob: asset.rawBlob,
            crop,
            rotation,
            flipped,
            targetWidth,
            targetHeight,
            format,
            quality,
            transparentBackground,
            jpgBackgroundColor,
          };
          worker.postMessage(payload);
        });
        return blob;
      } catch {
        // Gracefully fall through to main-thread Canvas implementation
      }
    }
  }

  return exportRasterOnMainThread(options);
}

async function exportRasterOnMainThread(options: RasterExportOptions): Promise<Blob> {
  const {
    asset,
    crop,
    rotation,
    flipped,
    targetWidth,
    targetHeight,
    format,
    quality,
    transparentBackground,
    jpgBackgroundColor,
  } = options;

  const outW = Math.max(1, Math.round(targetWidth));
  const outH = Math.max(1, Math.round(targetHeight));

  // For SVG-to-raster, upscale render resolution when target size exceeds natural SVG dimensions
  // so vector curves stay razor sharp!
  let renderUrl = asset.previewUrl;
  let tempSvgUrl: string | null = null;
  let renderScale = 1;

  if (asset.isSvg && asset.sanitizedSvg && asset.sanitizedSvg.length <= 1_500_000) {
    const scaleNeeded = Math.max(outW / Math.max(1, crop.width), outH / Math.max(1, crop.height));
    // Cap supersampling factor to avoid blowing browser canvas memory limits on mobile
    const maxDim = Math.max(asset.naturalWidth, asset.naturalHeight);
    const maxSafeScale = Math.max(1, Math.min(4, Math.floor(4096 / Math.max(1, maxDim))));
    renderScale = Math.max(1, Math.min(maxSafeScale, Math.ceil(scaleNeeded)));

    if (renderScale > 1) {
      const parser = new DOMParser();
      const doc = parser.parseFromString(asset.sanitizedSvg, 'image/svg+xml');
      const root = doc.documentElement;
      root.setAttribute('width', String(Math.round(asset.naturalWidth * renderScale)));
      root.setAttribute('height', String(Math.round(asset.naturalHeight * renderScale)));
      const serialized = new XMLSerializer().serializeToString(root);
      tempSvgUrl = URL.createObjectURL(new Blob([serialized], {type: 'image/svg+xml'}));
      renderUrl = tempSvgUrl;
    }
  }

  try {
    const img = await loadHtmlImage(renderUrl);
    const loadedW = img.naturalWidth || Math.round(asset.naturalWidth * renderScale);
    const loadedH = img.naturalHeight || Math.round(asset.naturalHeight * renderScale);
    const actualScaleX = loadedW / Math.max(1, asset.naturalWidth);
    const actualScaleY = loadedH / Math.max(1, asset.naturalHeight);
    const srcW = loadedW;
    const srcH = loadedH;
    const rotW = rotation === 90 || rotation === 270 ? srcH : srcW;
    const rotH = rotation === 90 || rotation === 270 ? srcW : srcH;

    let drawable: HTMLImageElement | HTMLCanvasElement = img;
    let rotCanvas: HTMLCanvasElement | null = null;

    if (rotation !== 0 || flipped) {
      rotCanvas = document.createElement('canvas');
      rotCanvas.width = rotW;
      rotCanvas.height = rotH;
      const rCtx = rotCanvas.getContext('2d');
      if (!rCtx) throw new Error('Unable to create 2D canvas context.');
      rCtx.save();
      rCtx.translate(rotW / 2, rotH / 2);
      rCtx.rotate((rotation * Math.PI) / 180);
      if (flipped) rCtx.scale(-1, 1);
      rCtx.drawImage(img, -srcW / 2, -srcH / 2, srcW, srcH);
      rCtx.restore();
      drawable = rotCanvas;
    }

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) throw new Error('Unable to create output 2D canvas context.');

    const needsBgFill = format === 'jpg' || !transparentBackground;
    if (needsBgFill) {
      ctx.fillStyle = jpgBackgroundColor || '#ffffff';
      ctx.fillRect(0, 0, outW, outH);
    }

    const cropScaleX = rotation === 90 || rotation === 270 ? actualScaleY : actualScaleX;
    const cropScaleY = rotation === 90 || rotation === 270 ? actualScaleX : actualScaleY;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      drawable,
      crop.x * cropScaleX,
      crop.y * cropScaleY,
      crop.width * cropScaleX,
      crop.height * cropScaleY,
      0,
      0,
      outW,
      outH,
    );

    // Free intermediate rotation canvas memory immediately
    if (rotCanvas) {
      rotCanvas.width = 0;
      rotCanvas.height = 0;
    }

    if (format === 'ico') {
      const pngBlob = await canvasToBlob(outCanvas, 'image/png');
      const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
      outCanvas.width = 0;
      outCanvas.height = 0;
      return buildIcoBlob([{width: outW, height: outH, pngBytes}]);
    }

    const mime =
      format === 'jpg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
    const q =
      format === 'jpg' || format === 'webp'
        ? Math.max(0.05, Math.min(1, quality / 100))
        : undefined;

    const resultBlob = await canvasToBlob(outCanvas, mime, q);
    outCanvas.width = 0;
    outCanvas.height = 0;
    return resultBlob;
  } finally {
    if (tempSvgUrl) {
      URL.revokeObjectURL(tempSvgUrl);
    }
  }
}
