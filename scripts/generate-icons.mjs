import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

/**
 * Pure-Node deterministic PNG & ICO generator for VectorTrim brand icons.
 * Renders the exact VectorTrim motif: indigo gradient backdrop, crisp crop frame,
 * diagonal vector path, and corner anchor nodes with 4x supersampling anti-aliasing.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const idat = zlib.deflateSync(raw, {level: 9});
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function sdfRoundedRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return outside + inside - r;
}

function sdfSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay)));
  return Math.hypot(pax - bax * h, pay - bay * h);
}

function blend(dst, r, g, b, a) {
  const alpha = Math.max(0, Math.min(1, a));
  const inv = 1 - alpha;
  dst[0] = r * alpha + dst[0] * inv;
  dst[1] = g * alpha + dst[1] * inv;
  dst[2] = b * alpha + dst[2] * inv;
  dst[3] = alpha + dst[3] * inv;
}

function sampleIconPixel(nx, ny, maskable) {
  // Map normalized [0, 1] -> virtual 512x512 coordinates
  // For maskable, scale artwork inside central 76% safe zone while keeping full-bleed background
  const bgT = (nx + ny) * 0.5;
  const bgR = 79 * (1 - bgT) + 49 * bgT; // #4F46E5 -> #312E81
  const bgG = 70 * (1 - bgT) + 46 * bgT;
  const bgB = 229 * (1 - bgT) + 129 * bgT;

  const col = [0, 0, 0, 0];

  if (maskable) {
    col[0] = bgR;
    col[1] = bgG;
    col[2] = bgB;
    col[3] = 1;
  } else {
    const bgSdf = sdfRoundedRect(nx * 512, ny * 512, 256, 256, 256, 256, 112);
    if (bgSdf <= 0.5) {
      const a = Math.max(0, Math.min(1, 0.5 - bgSdf));
      blend(col, bgR, bgG, bgB, a);
    } else {
      return col;
    }
  }

  // Transform artwork coordinates for safe-zone padding on maskable icons
  const scale = maskable ? 0.74 : 1.0;
  const x = ((nx - 0.5) / scale + 0.5) * 512;
  const y = ((ny - 0.5) / scale + 0.5) * 512;

  // Outer crop guides (top-left & bottom-right)
  const guideDist = Math.min(
    sdfSegment(x, y, 148, 92, 148, 148),
    sdfSegment(x, y, 148, 148, 92, 148),
    sdfSegment(x, y, 364, 420, 364, 364),
    sdfSegment(x, y, 364, 364, 420, 364),
  );
  if (guideDist < 11) {
    const a = Math.max(0, Math.min(1, 10.5 - guideDist)) * 0.65;
    blend(col, 165, 180, 252, a);
  }

  // Main crop frame stroke (216x216 centered at 256,256, stroke 24)
  const frameOuter = sdfRoundedRect(x, y, 256, 256, 108, 108, 12);
  const frameStroke = Math.abs(frameOuter) - 12;
  if (frameStroke < 1) {
    const a = Math.max(0, Math.min(1, 0.5 - frameStroke));
    blend(col, 245, 247, 255, a);
  }

  // Center vector chevron path (196,316 -> 256,202 -> 316,316)
  const vDist = Math.min(
    sdfSegment(x, y, 196, 316, 256, 202),
    sdfSegment(x, y, 256, 202, 316, 316),
  ) - 12;
  if (vDist < 1) {
    const a = Math.max(0, Math.min(1, 0.5 - vDist));
    blend(col, 255, 255, 255, a);
  }

  // Four corner anchor nodes
  const corners = [
    [148, 148],
    [364, 148],
    [148, 364],
    [364, 364],
  ];
  for (const [cx, cy] of corners) {
    const nodeOuter = sdfRoundedRect(x, y, cx, cy, 24, 24, 10);
    if (nodeOuter < 1) {
      const a = Math.max(0, Math.min(1, 0.5 - nodeOuter));
      blend(col, 49, 46, 129, a);
    }
    const nodeInner = sdfRoundedRect(x, y, cx, cy, 16, 16, 6);
    if (nodeInner < 1) {
      const a = Math.max(0, Math.min(1, 0.5 - nodeInner));
      blend(col, 255, 255, 255, a);
    }
  }

  // Apex circular vector node
  const apexDist = Math.hypot(x - 256, y - 202);
  if (apexDist < 20) {
    const a = Math.max(0, Math.min(1, 19.5 - apexDist));
    blend(col, 255, 255, 255, a);
  }
  if (apexDist < 13) {
    const a = Math.max(0, Math.min(1, 12.5 - apexDist));
    blend(col, 129, 140, 248, a);
  }

  return col;
}

function renderIcon(size, maskable = false) {
  const rgba = Buffer.alloc(size * size * 4);
  const ss = size <= 64 ? 4 : 2;
  const invSs = 1 / ss;
  const invCount = 1 / (ss * ss);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const nx = (x + (sx + 0.5) * invSs) / size;
          const ny = (y + (sy + 0.5) * invSs) / size;
          const c = sampleIconPixel(nx, ny, maskable);
          r += c[0];
          g += c[1];
          b += c[2];
          a += c[3];
        }
      }
      const idx = (y * size + x) * 4;
      rgba[idx] = Math.round(r * invCount);
      rgba[idx + 1] = Math.round(g * invCount);
      rgba[idx + 2] = Math.round(b * invCount);
      rgba[idx + 3] = Math.round(a * invCount * 255);
    }
  }

  return encodePNG(size, size, rgba);
}

function encodeICO(pngEntries) {
  const count = pngEntries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = ICO
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;

  for (const {size, png} of pngEntries) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0; // palette
    entry[3] = 0; // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bit count
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngEntries.map((e) => e.png)]);
}

const outDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(outDir, {recursive: true});

const png192 = renderIcon(192, false);
const png512 = renderIcon(512, false);
const pngMaskable512 = renderIcon(512, true);
const pngApple180 = renderIcon(180, false);
const png16 = renderIcon(16, false);
const png32 = renderIcon(32, false);
const faviconIco = encodeICO([
  {size: 16, png: png16},
  {size: 32, png: png32},
]);

fs.writeFileSync(path.join(outDir, 'pwa-192x192.png'), png192);
fs.writeFileSync(path.join(outDir, 'pwa-512x512.png'), png512);
fs.writeFileSync(path.join(outDir, 'pwa-maskable-512x512.png'), pngMaskable512);
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), pngApple180);
fs.writeFileSync(path.join(outDir, 'favicon.ico'), faviconIco);

console.log('Generated VectorTrim PWA PNG icons and favicon.ico successfully.');
