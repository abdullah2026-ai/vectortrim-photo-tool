<div align="center">
  <img src="./public/logo-horizontal.svg" alt="VectorTrim by ABD NIMIT" width="320" />

  <h3>Privacy-first browser utility for lossless SVG cropping, image resizing, format conversion, compression, and ICO generation.</h3>

  <p>
    <strong>100% Client-Side</strong> · <strong>True Vector SVG Export</strong> · <strong>Installable PWA</strong> · <strong>Mobile Touch-Ready</strong>
  </p>

  <p>
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
    <img src="https://img.shields.io/badge/PWA-Offline_Ready-4F46E5?style=flat-square&logo=pwa&logoColor=white" alt="PWA Ready" />
  </p>
</div>

---

## Overview

**VectorTrim by ABD NIMIT** is a lightweight, fast, and privacy-focused web application and Progressive Web App (PWA) for everyday image and vector workflows. Every operation—cropping, resizing, rotation, compression, format conversion, and `.ico` encoding—runs **100% locally in your browser**. No images are ever uploaded to external servers.

It pairs two focused workspaces with synchronized sizing preferences:

1. **JPG / PNG Converter** *(Primary)* — Crop, rotate, resize, compress, and convert `PNG`, `JPG`, `JPEG`, `WebP`, and `SVG` files into `PNG`, `JPG`, `WebP`, or `ICO` with transparent or custom-color background handling.
2. **SVG Cropper** — True lossless vector cropping via `DOMParser` and `XMLSerializer` that recalculates `viewBox` and rotation transforms while preserving `<defs>`, linear/radial gradients, filters, masks, and `<clipPath>` elements—never rasterizing SVG exports.

---

## Key Features

### Image & Vector Processing
- **Multi-Format Input**: Upload via file picker, drag-and-drop, or direct clipboard paste (`Ctrl/Cmd + V`) for `SVG`, `PNG`, `JPG`, `JPEG`, and `WebP` (up to 100 MB).
- **Built-In Sample SVG**: One-click layered geometric brand mark with gradients and clip paths to test lossless cropping immediately.
- **Strict Pipeline Separation**:
  - **SVG → SVG**: Pure vector `viewBox` and transform manipulation with optional markup compaction.
  - **Raster & SVG → Raster**: High-DPI Canvas API + `OffscreenCanvas` Web Worker pipeline for `PNG`, `JPG`, `WebP`, and native binary `ICO` generation.
- **Large SVG Resilience (10 MB+)**: Iterative non-recursive DOM sanitization, HTML5 parser fallback for >10 MB XML attributes, and a crisp display proxy for 60fps cropping while keeping the original sanitized vector intact for export.

### Precision Editing & Mobile Ergonomics
- **Interactive 8-Handle Cropper**: Smooth Pointer-Event resizing (4 corners + 4 edges + drag-to-move) with `44×44px` touch hitboxes and `touch-action: none` scroll locking on phones and tablets.
- **Aspect Ratio Presets**: `Free`, `1:1`, `16:9`, `4:3`, `3:2`, `9:16`, and `Custom` numeric ratios.
- **Synchronized Output Sizing**: `Original`, `% Scale`, `2x`, `Icon` (`16`–`512 px`), and `Custom` (`W × H` with aspect-ratio lock), automatically kept in sync between tabs.
- **Workspace Controls**: Undo / Redo (`Ctrl/Cmd + Z`, `Ctrl/Cmd + Shift + Z`), Zoom (`25%`–`400%` + Fit), Rotate 90° CCW/CW (preserving cropped region), Reset Crop, Replace, Clear, and keyboard arrow nudging.
- **Live Output Preview & Estimation**: Real debounced output dimensions and byte size calculation, plus a pre-download **Output Preview** modal with checkerboard, light, and dark backdrops.

### Privacy, Security & PWA
- **Zero-Upload Privacy**: All image data stays in local browser memory with automatic `URL.revokeObjectURL` cleanup.
- **Strict SVG Sanitization**: Strips `<script>`, `<foreignObject>`, inline `on*` event handlers, unsafe SMIL targets, and external URLs while preserving safe internal `#id` references and embedded raster data URIs. User SVGs are rendered strictly in isolated `<img>` Blob URLs.
- **Installable Offline PWA**: Includes `manifest.webmanifest`, Workbox Service Worker precaching, offline mode indicator, in-app **Install App** button (with iOS Safari installation guide), and full icon suite (`favicon.ico`, `icon.svg`, `apple-touch-icon.png`, `192×192`, `512×512`, and safe-zone padded maskable `512×512`).
- **SEO & AdSense Ready**: Configured with Open Graph, Twitter/X cards, Schema.org `WebApplication` JSON-LD, `robots.txt`, `sitemap.xml`, and a single compact, clearly labeled bottom advertisement slot ready for Google AdSense.

---

## Tech Stack

- **Framework**: React 19 + TypeScript + Vite
- **Styling**: Tailwind CSS v4 + Lucide React icons
- **Vector Engine**: Native `DOMParser` & `XMLSerializer`
- **Raster Engine**: Native HTML5 Canvas API, `OffscreenCanvas` Web Worker, and zero-dependency binary PNG-in-ICO encoder
- **PWA**: `vite-plugin-pwa` (Workbox)

---

## Getting Started

### Prerequisites
- Node.js `18+` (or Bun `1.1+`)

### Local Development

```bash
# 1. Clone the repository
git clone https://github.com/abdnimit1203/vectortrim.git
cd vectortrim

# 2. Install dependencies
npm install

# 3. Start the development server (http://localhost:3000)
npm run dev
```

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts Vite dev server on port `3000` with PWA dev mode enabled |
| `npm run build` | Builds the optimized production bundle, Service Worker, and `manifest.webmanifest` into `dist/` |
| `npm run preview` | Serves the production build locally for testing |
| `npm run lint` | Runs strict TypeScript type-checking (`tsc --noEmit`) |
| `node scripts/generate-icons.mjs` | Regenerates `favicon.ico`, `apple-touch-icon.png`, and PWA PNG icons in `public/` |

---

## Deployment Checklist

VectorTrim builds to a pure static site (`dist/`) and deploys cleanly on **Vercel**, **Netlify**, **Cloudflare Pages**, or **GitHub Pages** (HTTPS is required for Service Worker registration and PWA installation):

1. **Update Domain URLs**: Replace `https://vectortrim.example.com` in `index.html` (canonical & `og:url`), `public/robots.txt`, and `public/sitemap.xml` with your live production URL.
2. **Optional Google AdSense**: Insert your `<ins class="adsbygoogle">` unit inside `src/components/AdPlacement.tsx` when ready to monetize.
3. **Build & Deploy**:
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl / Cmd + V` | Paste an image or raw `<svg>` markup directly from clipboard |
| `Ctrl / Cmd + Z` | Undo last crop or rotation change |
| `Ctrl / Cmd + Shift + Z` or `Ctrl + Y` | Redo crop or rotation change |
| `Arrow Keys` *(+ `Shift` for 10px)* | Nudge active crop selection when focused |
| `Escape` | Close output preview modal |

---

## License

This project is open source and available under the [MIT License](LICENSE).

---

<div align="center">
  <p>
    Developed with ❤️ by <a href="https://github.com/abdnimit1203"><strong>ABD NIMIT</strong></a>
  </p>
  <p>
    <a href="https://github.com/abdnimit1203">GitHub</a> ·
    <a href="https://abdullah-ibne-ali.vercel.app">Portfolio</a>
  </p>
</div>
