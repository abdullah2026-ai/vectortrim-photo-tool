import type {LoadedImageAsset} from '../types/editor';
import {loadHtmlImage} from './rasterProcessor';

/** 0..1 of the photo */
export interface Point {
  x: number;
  y: number;
}
/** Top left, top right, bottom right, bottom left */
export type Corners = [Point, Point, Point, Point];
export type ScanLook = 'clean' | 'bw' | 'photo';

export interface ScanSettings {
  corners: Corners;
  look: ScanLook;
  /** Quarter turns to the right */
  turns: number;
}

export const DEFAULT_SCAN: ScanSettings = {
  corners: [
    {x: 0.06, y: 0.06},
    {x: 0.94, y: 0.06},
    {x: 0.94, y: 0.94},
    {x: 0.06, y: 0.94},
  ],
  look: 'clean',
  turns: 0,
};

/** False when the corners cross or fold in, which cannot be a sheet of paper. */
export function isValidQuad(corners: Corners): boolean {
  return corners.every((b, i) => {
    const a = corners[(i + 3) % 4];
    const c = corners[(i + 1) % 4];
    return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) > 0.002;
  });
}

function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d', {willReadFrequently: true});
  if (!ctx) throw new Error('This browser could not open a drawing canvas.');
  return ctx;
}

/** Copies the area between four corners (in pixels) onto a straight rectangle. */
function straighten(source: ImageData, [p0, p1, p2, p3]: Corners, width: number, height: number): ImageData {
  // Perspective transform from the unit square to the four corners
  const dx1 = p1.x - p2.x;
  const dy1 = p1.y - p2.y;
  const dx2 = p3.x - p2.x;
  const dy2 = p3.y - p2.y;
  const sx = p0.x - p1.x + p2.x - p3.x;
  const sy = p0.y - p1.y + p2.y - p3.y;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den;
  const h = (dx1 * sy - sx * dy1) / den;
  const a = p1.x - p0.x + g * p1.x;
  const b = p3.x - p0.x + h * p3.x;
  const d = p1.y - p0.y + g * p1.y;
  const e = p3.y - p0.y + h * p3.y;

  const {data: from, width: sw, height: sh} = source;
  const result = new ImageData(width, height);
  const to = result.data;
  let out = 0;
  for (let row = 0; row < height; row++) {
    const v = (row + 0.5) / height;
    for (let col = 0; col < width; col++, out += 4) {
      const u = (col + 0.5) / width;
      const w = g * u + h * v + 1;
      const x = Math.max(0, Math.min(sw - 1.001, (a * u + b * v + p0.x) / w - 0.5));
      const y = Math.max(0, Math.min(sh - 1.001, (d * u + e * v + p0.y) / w - 0.5));
      const x0 = x | 0;
      const y0 = y | 0;
      const fx = x - x0;
      const fy = y - y0;
      const i = (y0 * sw + x0) * 4;
      const right = x0 + 1 < sw ? 4 : 0;
      const below = y0 + 1 < sh ? sw * 4 : 0;
      for (let c = 0; c < 3; c++) {
        const top = from[i + c] * (1 - fx) + from[i + right + c] * fx;
        const bottom = from[i + below + c] * (1 - fx) + from[i + below + right + c] * fx;
        to[out + c] = top * (1 - fy) + bottom * fy;
      }
      to[out + 3] = 255;
    }
  }
  return result;
}

const CELLS = 32;

/**
 * Makes the paper white: works out how bright the empty paper is in every part of the
 * page and divides by it, which also removes shadows and yellow light.
 */
function cleanPaper(image: ImageData, blackAndWhite: boolean) {
  const {data, width, height} = image;
  const cell = Math.max(8, Math.ceil(Math.max(width, height) / CELLS));
  const cols = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  const paper = new Float32Array(cols * rows * 3);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const counts = new Uint32Array(256);
      const sums = new Float64Array(256 * 3);
      let total = 0;
      for (let y = r * cell; y < Math.min(height, (r + 1) * cell); y += 2) {
        for (let x = c * cell; x < Math.min(width, (c + 1) * cell); x += 2) {
          const i = (y * width + x) * 4;
          const light = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
          counts[light]++;
          for (let k = 0; k < 3; k++) sums[light * 3 + k] += data[i + k];
          total++;
        }
      }
      // The brightest quarter of the cell is paper, not ink
      let seen = 0;
      const sum = [0, 0, 0];
      for (let light = 255; light >= 0 && seen < total / 4; light--) {
        seen += counts[light];
        for (let k = 0; k < 3; k++) sum[k] += sums[light * 3 + k];
      }
      for (let k = 0; k < 3; k++) paper[(r * cols + c) * 3 + k] = sum[k] / Math.max(1, seen);
    }
  }

  // Cells much darker than the page are pictures or thick print, so they stay dark
  const floor = [0, 1, 2].map((k) => {
    const values = Float32Array.from({length: cols * rows}, (_, i) => paper[i * 3 + k]).sort();
    return Math.max(24, values[Math.floor(values.length * 0.8)] * 0.45);
  });
  const smooth = new Float32Array(paper.length);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      for (let k = 0; k < 3; k++) {
        let sum = 0;
        let n = 0;
        for (let y = Math.max(0, r - 1); y <= Math.min(rows - 1, r + 1); y++) {
          for (let x = Math.max(0, c - 1); x <= Math.min(cols - 1, c + 1); x++, n++) {
            sum += Math.max(floor[k], paper[(y * cols + x) * 3 + k]);
          }
        }
        smooth[(r * cols + c) * 3 + k] = sum / n;
      }
    }
  }

  const ratio = [0, 0, 0];
  for (let y = 0; y < height; y++) {
    const gy = Math.max(0, Math.min(rows - 1, (y + 0.5) / cell - 0.5));
    const r0 = gy | 0;
    const r1 = Math.min(rows - 1, r0 + 1);
    const fy = gy - r0;
    for (let x = 0; x < width; x++) {
      const gx = Math.max(0, Math.min(cols - 1, (x + 0.5) / cell - 0.5));
      const c0 = gx | 0;
      const c1 = Math.min(cols - 1, c0 + 1);
      const fx = gx - c0;
      const i = (y * width + x) * 4;
      for (let k = 0; k < 3; k++) {
        const top = smooth[(r0 * cols + c0) * 3 + k] * (1 - fx) + smooth[(r0 * cols + c1) * 3 + k] * fx;
        const bottom = smooth[(r1 * cols + c0) * 3 + k] * (1 - fx) + smooth[(r1 * cols + c1) * 3 + k] * fx;
        ratio[k] = data[i + k] / (top * (1 - fy) + bottom * fy);
      }
      if (blackAndWhite) {
        // A soft step instead of a hard one keeps the edges of the letters smooth
        const t = Math.max(0, Math.min(1, (ratio[0] * 0.3 + ratio[1] * 0.59 + ratio[2] * 0.11 - 0.55) / 0.27));
        data[i] = data[i + 1] = data[i + 2] = 255 * t * t * (3 - 2 * t);
      } else {
        for (let k = 0; k < 3; k++) data[i + k] = ((ratio[k] - 0.1) / 0.8) * 255;
      }
    }
  }
}

/** The finished page. `maxSide` limits the longest side in pixels. */
export async function renderScan(asset: LoadedImageAsset, {corners, look, turns}: ScanSettings, maxSide: number): Promise<HTMLCanvasElement> {
  const image = await loadHtmlImage(asset.previewUrl);
  const {naturalWidth, naturalHeight} = asset;
  const side = (from: Point, to: Point) => Math.hypot((to.x - from.x) * naturalWidth, (to.y - from.y) * naturalHeight);
  const [tl, tr, br, bl] = corners;
  const fullWidth = Math.max(side(tl, tr), side(bl, br));
  const fullHeight = Math.max(side(tl, bl), side(tr, br));
  // Shrink the photo first: less memory, and small print is averaged instead of skipped
  const scale = Math.min(1, maxSide / Math.max(fullWidth, fullHeight));

  const photo = document.createElement('canvas');
  photo.width = Math.max(2, Math.round(naturalWidth * scale));
  photo.height = Math.max(2, Math.round(naturalHeight * scale));
  const photoCtx = context(photo);
  photoCtx.fillStyle = '#ffffff';
  photoCtx.fillRect(0, 0, photo.width, photo.height);
  photoCtx.imageSmoothingQuality = 'high';
  photoCtx.drawImage(image, 0, 0, photo.width, photo.height);
  const pixels = photoCtx.getImageData(0, 0, photo.width, photo.height);

  const inPixels = corners.map(({x, y}) => ({x: x * photo.width, y: y * photo.height})) as Corners;
  const page = straighten(pixels, inPixels, Math.max(1, Math.round(fullWidth * scale)), Math.max(1, Math.round(fullHeight * scale)));
  // Frees the memory at once; phones have little of it
  photo.width = photo.height = 0;
  if (look !== 'photo') cleanPaper(page, look === 'bw');

  const flat = document.createElement('canvas');
  flat.width = page.width;
  flat.height = page.height;
  context(flat).putImageData(page, 0, 0);
  if (turns % 4 === 0) return flat;

  const turned = document.createElement('canvas');
  const sideways = turns % 2 === 1;
  turned.width = sideways ? flat.height : flat.width;
  turned.height = sideways ? flat.width : flat.height;
  const ctx = context(turned);
  ctx.translate(turned.width / 2, turned.height / 2);
  ctx.rotate((turns * Math.PI) / 2);
  ctx.drawImage(flat, -flat.width / 2, -flat.height / 2);
  flat.width = flat.height = 0;
  return turned;
}
