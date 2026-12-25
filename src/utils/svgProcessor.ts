import type {CropRect, RotationDegrees} from '../types/editor';

export interface ParsedSvgResult {
  sanitizedSvg: string;
  naturalWidth: number;
  naturalHeight: number;
  viewBox: {minX: number; minY: number; width: number; height: number};
}

const DISALLOWED_TAGS = new Set([
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'applet',
  'audio',
  'video',
  'canvas',
  'link',
  'meta',
  'base',
]);

const URL_ATTRS = new Set(['href', 'xlink:href', 'src', 'action', 'formaction']);

// Safe raster data URIs (explicitly excludes image/svg+xml and text/html)
const SAFE_RASTER_DATA_URI =
  /^data:image\/(png|jpe?g|webp|gif|bmp|avif);base64,[a-z0-9+/=\s]+$/i;

function isSafeSvgReference(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  // Allow internal fragment references (#gradientId, #clipId, #maskId)
  if (trimmed.startsWith('#')) return true;
  // Allow embedded raster data URIs (common in large SVGs exported from design tools)
  if (trimmed.startsWith('data:image/') && SAFE_RASTER_DATA_URI.test(trimmed)) {
    return true;
  }
  // Block javascript:, vbscript:, data:image/svg+xml, data:text/html, and external http(s): / // URLs
  return false;
}

function sanitizeStyleValue(styleValue: string): string {
  // Fast exit when no dangerous directives or url() appear
  if (
    !/(@import|expression|javascript|vbscript|url\s*\()/i.test(styleValue)
  ) {
    return styleValue;
  }

  let cleaned = styleValue
    .replace(/@import[^;]*;?/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/vbscript\s*:/gi, '');

  cleaned = cleaned.replace(
    /url\s*\(\s*(['"]?)([^'")]+)\1\s*\)/gi,
    (_match, _quote, urlInner: string) => {
      const target = urlInner.trim();
      if (target.startsWith('#')) {
        return `url(${target})`;
      }
      if (target.startsWith('data:image/') && SAFE_RASTER_DATA_URI.test(target)) {
        return `url("${target}")`;
      }
      return 'none';
    },
  );

  return cleaned;
}

function parseLengthPx(raw: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.endsWith('%')) return null;
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(px|pt|pc|mm|cm|in)?$/i.exec(
    trimmed,
  );
  if (!match) return null;
  const val = parseFloat(match[1]);
  if (!Number.isFinite(val) || val <= 0) return null;
  const unit = (match[2] || 'px').toLowerCase();
  const unitToPx: Record<string, number> = {
    px: 1,
    pt: 96 / 72,
    pc: 16,
    in: 96,
    cm: 96 / 2.54,
    mm: 96 / 25.4,
  };
  return val * (unitToPx[unit] ?? 1);
}

function parseViewBox(
  svgEl: Element,
): {minX: number; minY: number; width: number; height: number} | null {
  const vbAttr = svgEl.getAttribute('viewBox') || svgEl.getAttribute('viewbox');
  if (!vbAttr) return null;
  const parts = vbAttr
    .trim()
    .split(/[\s,]+/)
    .map((n) => parseFloat(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
    return null;
  }
  const [minX, minY, width, height] = parts;
  if (width <= 0 || height <= 0) return null;
  return {minX, minY, width, height};
}

/**
 * Parses SVG text with image/svg+xml first, falling back to the HTML5 parser when
 * huge single attributes (>10 MB embedded raster data URIs) exceed libxml2's XML parser cap.
 */
function parseSvgDocument(rawSvgText: string): Element {
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(rawSvgText, 'image/svg+xml');
  const parserError = xmlDoc.querySelector('parsererror');

  if (!parserError && xmlDoc.documentElement?.localName.toLowerCase() === 'svg') {
    return xmlDoc.documentElement;
  }

  // Fallback for huge SVGs (>10 MB attributes) or minor XML quirks: HTML5 parser has no 10 MB attribute cap
  if (/<svg[\s>]/i.test(rawSvgText)) {
    const htmlDoc = parser.parseFromString(rawSvgText, 'text/html');
    const htmlSvg = htmlDoc.querySelector('svg');
    if (htmlSvg) {
      return htmlSvg;
    }
  }

  throw new Error('Invalid SVG markup. Please verify the file is a valid SVG.');
}

/**
 * Strict SVG sanitizer & metadata parser.
 * Uses an iterative stack (handles 100k+ path nodes cleanly without recursion overflow).
 * Removes scripts, event handlers, foreignObject, unsafe SMIL targets, and external resource URLs
 * while preserving genuine vector shapes, gradients, filters, masks, clipPaths, and safe raster data URIs.
 */
export function sanitizeAndParseSvg(rawSvgText: string): ParsedSvgResult {
  const trimmed = rawSvgText.trim();
  if (!trimmed) {
    throw new Error('The SVG file is empty.');
  }

  const root = parseSvgDocument(trimmed);

  // Ensure standard SVG namespace
  if (!root.getAttribute('xmlns')) {
    root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }

  let usesXlink = false;

  // Iterative DOM sanitization pass (safe for huge 10+ MB SVGs with tens of thousands of nodes)
  const stack: Element[] = [root];
  while (stack.length > 0) {
    const el = stack.pop()!;

    // Sanitize attributes on this element
    const attrs = Array.from(el.attributes);
    for (let i = 0; i < attrs.length; i++) {
      const attr = attrs[i];
      const lowerName = attr.name.toLowerCase();

      // Strip all inline event handlers (onload, onclick, onerror, etc.)
      if (lowerName.startsWith('on')) {
        el.removeAttribute(attr.name);
        continue;
      }

      if (lowerName === 'xlink:href' || lowerName.endsWith(':href')) {
        usesXlink = true;
      }

      // Sanitize href / xlink:href / src
      if (URL_ATTRS.has(lowerName) || lowerName.endsWith(':href')) {
        if (!isSafeSvgReference(attr.value)) {
          el.removeAttribute(attr.name);
        }
        continue;
      }

      // Sanitize inline style attributes
      if (lowerName === 'style') {
        const sanitized = sanitizeStyleValue(attr.value);
        if (sanitized !== attr.value) {
          el.setAttribute(attr.name, sanitized);
        }
        continue;
      }

      // Sanitize presentation attributes that may accept url(...) like fill, stroke, filter, clip-path, mask
      if (attr.value.includes('url(') || attr.value.includes('URL(')) {
        const sanitized = sanitizeStyleValue(attr.value);
        if (sanitized !== attr.value) {
          el.setAttribute(attr.name, sanitized);
        }
      }
    }

    // Queue children iteratively, removing disallowed tags
    const children = Array.from(el.children);
    for (let i = children.length - 1; i >= 0; i--) {
      const child = children[i];
      const tag = child.localName.toLowerCase();

      if (DISALLOWED_TAGS.has(tag)) {
        child.remove();
        continue;
      }

      if (tag === 'style' && child.textContent) {
        child.textContent = sanitizeStyleValue(child.textContent);
      }

      if (tag === 'set' || tag.startsWith('animate')) {
        const targetAttr = (child.getAttribute('attributeName') || '').toLowerCase();
        if (
          targetAttr.includes('href') ||
          targetAttr.includes('src') ||
          targetAttr.startsWith('on')
        ) {
          child.remove();
          continue;
        }
      }

      stack.push(child);
    }
  }

  if (usesXlink && !root.getAttribute('xmlns:xlink')) {
    root.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  }

  // Normalize viewBox attribute casing (HTML5 parser lowercases attribute names)
  const existingVb = parseViewBox(root);
  if (root.hasAttribute('viewbox') && !root.hasAttribute('viewBox')) {
    const val = root.getAttribute('viewbox');
    root.removeAttribute('viewbox');
    if (val) root.setAttribute('viewBox', val);
  }

  const attrW = parseLengthPx(root.getAttribute('width'));
  const attrH = parseLengthPx(root.getAttribute('height'));

  const viewBox = existingVb ?? {
    minX: 0,
    minY: 0,
    width: attrW ?? 512,
    height: attrH ?? 512,
  };

  if (!existingVb) {
    root.setAttribute(
      'viewBox',
      `${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}`,
    );
  }

  const naturalWidth = Math.max(1, Math.round(attrW ?? viewBox.width));
  const naturalHeight = Math.max(1, Math.round(attrH ?? viewBox.height));

  // Ensure explicit pixel width/height on root so <img> rendering & aspect calculations are deterministic
  root.setAttribute('width', String(naturalWidth));
  root.setAttribute('height', String(naturalHeight));

  const serializer = new XMLSerializer();
  const sanitizedSvg = serializer.serializeToString(root);

  return {
    sanitizedSvg,
    naturalWidth,
    naturalHeight,
    viewBox,
  };
}

/**
 * Generates a reliable, lightweight preview Blob URL for huge SVGs (> 1.5 MB).
 * Handles two real-world browser limitations on 10+ MB SVGs:
 * 1. GPU compositing drop / sluggishness when CSS-transforming huge SVG blobs inside <img>.
 * 2. Chromium libxml2's 10 MB single-attribute cap on embedded raster data URIs inside <img>.
 * Always keeps the original sanitized SVG intact for genuine vector SVG exports.
 */
export async function createResilientSvgPreviewUrl(params: {
  sanitizedSvg: string;
  naturalWidth: number;
  naturalHeight: number;
}): Promise<string> {
  const {sanitizedSvg, naturalWidth, naturalHeight} = params;
  const svgBlob = new Blob([sanitizedSvg], {type: 'image/svg+xml;charset=utf-8'});
  const directUrl = URL.createObjectURL(svgBlob);

  const loadImage = (src: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Image decode failed'));
      img.src = src;
    });

  // For standard SVGs (<= 1.5 MB), render directly via the sanitized SVG Blob URL
  if (sanitizedSvg.length <= 1_500_000) {
    try {
      await loadImage(directUrl);
      return directUrl;
    } catch {
      URL.revokeObjectURL(directUrl);
      throw new Error('The SVG file could not be rendered by the browser.');
    }
  }

  // For large SVGs (> 1.5 MB), bake a crisp max-2048px display proxy PNG for fast, reliable 60fps preview
  const maxPreviewDim = 2048;
  const scale = Math.min(1, maxPreviewDim / Math.max(1, naturalWidth, naturalHeight));
  const proxyW = Math.max(1, Math.round(naturalWidth * scale));
  const proxyH = Math.max(1, Math.round(naturalHeight * scale));

  try {
    const img = await loadImage(directUrl);
    const canvas = document.createElement('canvas');
    canvas.width = proxyW;
    canvas.height = proxyH;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, proxyW, proxyH);
      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png'),
      );
      canvas.width = 0;
      canvas.height = 0;
      if (pngBlob) {
        URL.revokeObjectURL(directUrl);
        return URL.createObjectURL(pngBlob);
      }
    }
    return directUrl;
  } catch {
    // Fallback when Chromium's libxml2 rejects an SVG attribute > 10 MB inside <img>:
    // Reconstruct a composite preview by drawing embedded raster <image> elements & vector overlays.
    URL.revokeObjectURL(directUrl);

    const htmlDoc = new DOMParser().parseFromString(sanitizedSvg, 'text/html');
    const svgRoot = htmlDoc.querySelector('svg');
    if (!svgRoot) {
      throw new Error('This large SVG exceeds browser XML attribute limits and could not be previewed.');
    }

    const vb = parseViewBox(svgRoot) ?? {
      minX: 0,
      minY: 0,
      width: naturalWidth,
      height: naturalHeight,
    };

    const canvas = document.createElement('canvas');
    canvas.width = proxyW;
    canvas.height = proxyH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Unable to initialize canvas for large SVG preview.');
    }

    // Draw any embedded raster <image> tags first (the typical cause of >10 MB SVGs)
    const imageNodes = Array.from(svgRoot.querySelectorAll('image'));
    let drewAnyLayer = false;

    for (const imgEl of imageNodes) {
      const href = imgEl.getAttribute('href') || imgEl.getAttribute('xlink:href') || '';
      if (!href.startsWith('data:image/') || !SAFE_RASTER_DATA_URI.test(href)) continue;

      try {
        const embeddedImg = await loadImage(href);
        const ix = parseLengthPx(imgEl.getAttribute('x')) ?? 0;
        const iy = parseLengthPx(imgEl.getAttribute('y')) ?? 0;
        const iw = parseLengthPx(imgEl.getAttribute('width')) ?? vb.width;
        const ih = parseLengthPx(imgEl.getAttribute('height')) ?? vb.height;

        const dx = ((ix - vb.minX) / vb.width) * proxyW;
        const dy = ((iy - vb.minY) / vb.height) * proxyH;
        const dw = (iw / vb.width) * proxyW;
        const dh = (ih / vb.height) * proxyH;

        ctx.drawImage(embeddedImg, dx, dy, dw, dh);
        drewAnyLayer = true;
      } catch {
        // Ignore unreadable embedded frame and continue
      }

      // Remove huge embedded <image> from a temporary clone so vector overlay renders cleanly on top
      imgEl.remove();
    }

    // Render remaining vector overlay on top if any vector nodes exist
    try {
      const overlayMarkup = new XMLSerializer().serializeToString(svgRoot);
      const overlayUrl = URL.createObjectURL(
        new Blob([overlayMarkup], {type: 'image/svg+xml;charset=utf-8'}),
      );
      try {
        const overlayImg = await loadImage(overlayUrl);
        ctx.drawImage(overlayImg, 0, 0, proxyW, proxyH);
        drewAnyLayer = true;
      } finally {
        URL.revokeObjectURL(overlayUrl);
      }
    } catch {
      // If vector overlay fails, embedded raster layer is still preserved
    }

    if (!drewAnyLayer) {
      canvas.width = 0;
      canvas.height = 0;
      throw new Error(
        'This SVG is too complex for browser preview (>10 MB XML limit). Try simplifying paths or exporting smaller layers.',
      );
    }

    const proxyBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png'),
    );
    canvas.width = 0;
    canvas.height = 0;
    if (!proxyBlob) {
      throw new Error('Failed to generate preview for large SVG.');
    }
    return URL.createObjectURL(proxyBlob);
  }
}

/**
 * Pure Vector SVG Cropping Pipeline.
 * Never rasterizes! Preserves all vector nodes, <defs>, gradients, filters, masks, and <clipPath>.
 * Accurately maps crop rectangle, mirroring and 90° rotations into the original viewBox coordinate space.
 */
export function cropSvgVector(params: {
  sanitizedSvg: string;
  naturalWidth: number;
  naturalHeight: number;
  crop: CropRect;
  rotation: RotationDegrees;
  flipped: boolean;
  targetWidth: number;
  targetHeight: number;
  optimize: boolean;
}): Blob {
  const {
    sanitizedSvg,
    naturalWidth,
    naturalHeight,
    crop,
    rotation,
    flipped,
    targetWidth,
    targetHeight,
    optimize,
  } = params;

  const fmt = (n: number) => {
    const rounded = optimize ? Math.round(n * 100) / 100 : Math.round(n * 1000) / 1000;
    return Number.isFinite(rounded) ? String(rounded) : '0';
  };

  // Fast string-level root attribute crop for huge SVGs (> 2 MB) at 0° rotation:
  // Preserves 100% of internal vector/embedded data without slow 15+ MB XML DOM re-serialization!
  if (rotation === 0 && !flipped && sanitizedSvg.length > 2_000_000) {
    const openTagMatch = /^<svg\b[^>]*>/i.exec(sanitizedSvg);
    if (openTagMatch) {
      let openTag = openTagMatch[0];
      const vbMatch = /\bviewBox\s*=\s*["']([^"']+)["']/i.exec(openTag);
      const vbParts = vbMatch
        ? vbMatch[1]
            .trim()
            .split(/[\s,]+/)
            .map((n) => parseFloat(n))
        : [0, 0, naturalWidth, naturalHeight];
      const vb =
        vbParts.length === 4 && vbParts.every((n) => Number.isFinite(n)) && vbParts[2] > 0 && vbParts[3] > 0
          ? {minX: vbParts[0], minY: vbParts[1], width: vbParts[2], height: vbParts[3]}
          : {minX: 0, minY: 0, width: naturalWidth, height: naturalHeight};

      const scaleX = vb.width / naturalWidth;
      const scaleY = vb.height / naturalHeight;
      const newVb = `${fmt(vb.minX + crop.x * scaleX)} ${fmt(vb.minY + crop.y * scaleY)} ${fmt(
        crop.width * scaleX,
      )} ${fmt(crop.height * scaleY)}`;

      const outW = String(Math.max(1, Math.round(targetWidth)));
      const outH = String(Math.max(1, Math.round(targetHeight)));

      const upsertAttr = (tag: string, name: string, value: string): string => {
        const rx = new RegExp(`\\b${name}\\s*=\\s*(?:"[^"]*"|'[^']*')`, 'i');
        if (rx.test(tag)) {
          return tag.replace(rx, `${name}="${value}"`);
        }
        return tag.replace(/>$/, ` ${name}="${value}">`);
      };

      openTag = upsertAttr(openTag, 'viewBox', newVb);
      openTag = upsertAttr(openTag, 'width', outW);
      openTag = upsertAttr(openTag, 'height', outH);

      const updated = openTag + sanitizedSvg.slice(openTagMatch[0].length);
      return new Blob([updated], {type: 'image/svg+xml;charset=utf-8'});
    }
  }

  const root = parseSvgDocument(sanitizedSvg);
  const doc = root.ownerDocument;

  const vb = parseViewBox(root) ?? {
    minX: 0,
    minY: 0,
    width: naturalWidth,
    height: naturalHeight,
  };

  // Scale factors from natural preview pixels to internal SVG viewBox units
  const scaleX = vb.width / naturalWidth;
  const scaleY = vb.height / naturalHeight;

  if (rotation === 0 && !flipped) {
    const newMinX = vb.minX + crop.x * scaleX;
    const newMinY = vb.minY + crop.y * scaleY;
    const newW = crop.width * scaleX;
    const newH = crop.height * scaleY;

    root.setAttribute('viewBox', `${fmt(newMinX)} ${fmt(newMinY)} ${fmt(newW)} ${fmt(newH)}`);
  } else {
    const svgNs = 'http://www.w3.org/2000/svg';
    const wrapper = doc.createElementNS(svgNs, 'g');

    const normTx = -vb.minX;
    const normTy = -vb.minY;

    // Moves the artwork to 0,0 and mirrors it there, before any rotation
    const mirror = flipped ? `translate(${fmt(vb.width)}, 0) scale(-1, 1) ` : '';
    const place = `${mirror}translate(${fmt(normTx)}, ${fmt(normTy)})`;
    let rotateTransform = place;
    let rotScaleX = scaleX;
    let rotScaleY = scaleY;

    if (rotation === 90) {
      rotateTransform = `translate(${fmt(vb.height)}, 0) rotate(90) ${place}`;
      rotScaleX = vb.height / naturalHeight;
      rotScaleY = vb.width / naturalWidth;
    } else if (rotation === 180) {
      rotateTransform = `translate(${fmt(vb.width)}, ${fmt(vb.height)}) rotate(180) ${place}`;
      rotScaleX = scaleX;
      rotScaleY = scaleY;
    } else if (rotation === 270) {
      rotateTransform = `translate(0, ${fmt(vb.width)}) rotate(270) ${place}`;
      rotScaleX = vb.height / naturalHeight;
      rotScaleY = vb.width / naturalWidth;
    }

    wrapper.setAttribute('transform', rotateTransform);

    const nonVisualTags = new Set(['defs', 'style', 'title', 'desc', 'metadata']);
    const childNodes = Array.from(root.childNodes);
    for (const node of childNodes) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const tag = (node as Element).localName.toLowerCase();
        if (nonVisualTags.has(tag)) continue;
      }
      wrapper.appendChild(node);
    }

    root.appendChild(wrapper);

    const newMinX = crop.x * rotScaleX;
    const newMinY = crop.y * rotScaleY;
    const newW = crop.width * rotScaleX;
    const newH = crop.height * rotScaleY;

    root.setAttribute('viewBox', `${fmt(newMinX)} ${fmt(newMinY)} ${fmt(newW)} ${fmt(newH)}`);
  }

  root.setAttribute('width', String(Math.max(1, Math.round(targetWidth))));
  root.setAttribute('height', String(Math.max(1, Math.round(targetHeight))));

  if (optimize && sanitizedSvg.length <= 2_000_000) {
    const stack: Node[] = [root];
    while (stack.length > 0) {
      const node = stack.pop()!;
      const children = Array.from(node.childNodes);
      for (let i = children.length - 1; i >= 0; i--) {
        const child = children[i];
        if (child.nodeType === Node.COMMENT_NODE) {
          child.parentNode?.removeChild(child);
        } else if (
          child.nodeType === Node.ELEMENT_NODE &&
          (child as Element).localName.toLowerCase() === 'metadata'
        ) {
          child.parentNode?.removeChild(child);
        } else {
          stack.push(child);
        }
      }
    }
  }

  const serializer = new XMLSerializer();
  let outputXml = serializer.serializeToString(root);

  if (optimize && outputXml.length <= 2_000_000) {
    outputXml = outputXml.replace(/>\s+</g, '><').trim();
  }

  return new Blob([outputXml], {type: 'image/svg+xml;charset=utf-8'});
}
