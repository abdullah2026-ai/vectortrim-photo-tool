import type {CropRect, ExportFormat, RotationDegrees} from '../types/editor';
import {buildIcoBlob} from '../utils/icoEncoder';

export interface RasterWorkerRequest {
  id: number;
  blob: Blob;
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

export interface RasterWorkerResponse {
  id: number;
  ok: boolean;
  blob?: Blob;
  error?: string;
}

function getTargetMime(format: Exclude<ExportFormat, 'svg'>): string {
  switch (format) {
    case 'png':
    case 'ico':
      return 'image/png';
    case 'jpg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
  }
}

self.onmessage = async (event: MessageEvent<RasterWorkerRequest>) => {
  const req = event.data;
  try {
    if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') {
      throw new Error('OffscreenCanvas unavailable in worker');
    }

    const bitmap = await createImageBitmap(req.blob);
    try {
      const natW = bitmap.width;
      const natH = bitmap.height;
      const rotW = req.rotation === 90 || req.rotation === 270 ? natH : natW;
      const rotH = req.rotation === 90 || req.rotation === 270 ? natW : natH;

      // Step 1: Rotate and mirror onto an OffscreenCanvas if needed
      let sourceDrawable: ImageBitmap | OffscreenCanvas = bitmap;
      if (req.rotation !== 0 || req.flipped) {
        const rotCanvas = new OffscreenCanvas(rotW, rotH);
        const rCtx = rotCanvas.getContext('2d');
        if (!rCtx) throw new Error('Unable to acquire 2D context in worker.');
        rCtx.save();
        rCtx.translate(rotW / 2, rotH / 2);
        rCtx.rotate((req.rotation * Math.PI) / 180);
        if (req.flipped) rCtx.scale(-1, 1);
        rCtx.drawImage(bitmap, -natW / 2, -natH / 2);
        rCtx.restore();
        sourceDrawable = rotCanvas;
      }

      // Step 2: Crop & resize onto target OffscreenCanvas
      const outW = Math.max(1, Math.round(req.targetWidth));
      const outH = Math.max(1, Math.round(req.targetHeight));
      const outCanvas = new OffscreenCanvas(outW, outH);
      const ctx = outCanvas.getContext('2d');
      if (!ctx) throw new Error('Unable to acquire output 2D context in worker.');

      const needsBgFill = req.format === 'jpg' || !req.transparentBackground;
      if (needsBgFill) {
        ctx.fillStyle = req.jpgBackgroundColor || '#ffffff';
        ctx.fillRect(0, 0, outW, outH);
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(
        sourceDrawable,
        req.crop.x,
        req.crop.y,
        req.crop.width,
        req.crop.height,
        0,
        0,
        outW,
        outH,
      );

      if (req.format === 'ico') {
        const pngBlob = await outCanvas.convertToBlob({type: 'image/png'});
        const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
        const icoBlob = buildIcoBlob([{width: outW, height: outH, pngBytes}]);
        const res: RasterWorkerResponse = {id: req.id, ok: true, blob: icoBlob};
        self.postMessage(res);
        return;
      }

      const mime = getTargetMime(req.format);
      const qualityRatio =
        req.format === 'jpg' || req.format === 'webp'
          ? Math.max(0.05, Math.min(1, req.quality / 100))
          : undefined;

      const outBlob = await outCanvas.convertToBlob({
        type: mime,
        quality: qualityRatio,
      });

      const res: RasterWorkerResponse = {id: req.id, ok: true, blob: outBlob};
      self.postMessage(res);
    } finally {
      bitmap.close();
    }
  } catch (err) {
    const res: RasterWorkerResponse = {
      id: req.id,
      ok: false,
      error: err instanceof Error ? err.message : 'Worker rasterization failed',
    };
    self.postMessage(res);
  }
};
