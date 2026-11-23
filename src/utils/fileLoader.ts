import type {LoadedImageAsset} from '../types/editor';
import {stripExtension} from './formatters';
import {SAMPLE_SVG_MARKUP, SAMPLE_SVG_NAME} from './sampleSvg';
import {createResilientSvgPreviewUrl, sanitizeAndParseSvg} from './svgProcessor';

const ACCEPTED_EXTENSIONS = new Set(['svg', 'jpg', 'jpeg', 'png', 'webp']);
const ACCEPTED_MIMES = new Set([
  'image/svg+xml',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const MAX_FILE_BYTES = 100 * 1024 * 1024; // 100 MB safety cap for local browser processing

function getFileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

function probeImageDimensions(url: string): Promise<{width: number; height: number}> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (!w || !h) {
        reject(new Error('Could not determine image dimensions.'));
        return;
      }
      resolve({width: w, height: h});
    };
    img.onerror = () => reject(new Error('The selected file could not be decoded as an image.'));
    img.src = url;
  });
}

export async function loadImageFile(file: File): Promise<LoadedImageAsset> {
  if (file.size === 0) {
    throw new Error('The selected file is empty.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('File exceeds the 100 MB local browser processing limit.');
  }

  const ext = getFileExtension(file.name);
  const mime = (file.type || '').toLowerCase();
  const isSvg = mime === 'image/svg+xml' || ext === 'svg';

  if (!isSvg && !ACCEPTED_MIMES.has(mime) && !ACCEPTED_EXTENSIONS.has(ext)) {
    throw new Error('Unsupported format. Please upload an SVG, PNG, JPG, JPEG, or WebP file.');
  }

  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const originalName = file.name || (isSvg ? 'pasted-vector.svg' : 'pasted-image.png');
  const baseName = stripExtension(originalName);

  if (isSvg) {
    const rawText = await file.text();
    const {sanitizedSvg, naturalWidth, naturalHeight} = sanitizeAndParseSvg(rawText);
    const safeBlob = new Blob([sanitizedSvg], {type: 'image/svg+xml;charset=utf-8'});

    const previewUrl = await createResilientSvgPreviewUrl({
      sanitizedSvg,
      naturalWidth,
      naturalHeight,
    });

    return {
      id,
      originalName,
      baseName,
      mimeType: 'image/svg+xml',
      isSvg: true,
      fileSize: file.size,
      naturalWidth,
      naturalHeight,
      previewUrl,
      rawBlob: safeBlob,
      sanitizedSvg,
    };
  }

  // Raster file (PNG, JPG, WebP)
  const previewUrl = URL.createObjectURL(file);
  try {
    const {width, height} = await probeImageDimensions(previewUrl);
    return {
      id,
      originalName,
      baseName,
      mimeType: mime || `image/${ext === 'jpg' ? 'jpeg' : ext}`,
      isSvg: false,
      fileSize: file.size,
      naturalWidth: width,
      naturalHeight: height,
      previewUrl,
      rawBlob: file,
      sanitizedSvg: null,
    };
  } catch (err) {
    URL.revokeObjectURL(previewUrl);
    throw err;
  }
}

export async function loadSampleSvgAsset(): Promise<LoadedImageAsset> {
  const file = new File([SAMPLE_SVG_MARKUP], SAMPLE_SVG_NAME, {
    type: 'image/svg+xml',
  });
  return loadImageFile(file);
}
