<div align="center">
  <img src="./public/logo-horizontal.svg" alt="VectorTrim by ABD NIMIT" width="320" />

  <h3>Small, private photo, audio and video tools that run in your browser.</h3>

  <p>
    <strong>Works offline</strong> · <strong>Mobile-friendly</strong> · <strong>Installable app</strong> · <strong>Nothing is uploaded</strong>
  </p>
</div>

---

## Tools

| Tool | What it does | Internet |
| :--- | :--- | :--- |
| **JPG / PNG Converter** | Crop, rotate, resize, compress and convert images to PNG, JPG, WebP or ICO. On a phone or tablet, **Take Photo** opens the camera | Not needed |
| **SVG Cropper** | Crop SVGs and keep them as real vectors | Not needed |
| **Audio Trimmer** | Open an audio file, or a video to take its audio (up to 10 minutes and 500 MB). Cut, fade in/out, join clips with a pause or crossfade, optional voice clean-up (noise cancel), export MP3 / WAV / M4A / OGG | Not needed |
| **Video Trimmer** | Cut a video, make it smaller (1080p / 720p / 480p) or remove the sound; saves MP4, up to 500 MB | Not needed |
| **Voice Recorder** | Record up to 10 minutes as MP3 and send it straight to the Audio Trimmer | Not needed |
| **Watermark** | Put text or a logo on a photo: drag to place, resize, rotate, fade, or repeat over the whole photo | Not needed |
| **Image to PDF** | Turn photos, or paper pages taken with the camera, into one PDF | Not needed |
| **Batch Images** | Shrink or convert many photos at once and save them as a ZIP | Not needed |
| **QR Code** | Make a QR code for a link, text or Wi-Fi, as PNG or SVG | Not needed |
| **YouTube Thumbnail** | Save the cover image of a YouTube video | Needed |
| **Video Downloader** | Shortcut that opens an outside downloader site in a new tab. You can change the link | Needed |

The **All Tools** page shows them all as cards. Every result can be downloaded, and shared straight to other apps where the browser supports it.

Your files are processed on your device and never leave it unless you share them. Once the app has been opened online, the tools marked "Not needed" work without internet. YouTube Thumbnail asks YouTube for the image. The downloader only opens an outside site, which has its own ads and rules.

More tools will be added step by step. See [ROADMAP.md](ROADMAP.md).

---

## Run locally

```bash
git clone https://github.com/abdullah2026-ai/vectortrim-photo-tool.git
cd vectortrim-photo-tool
npm install
npm run dev        # http://localhost:3000
```

`npm run build` makes the static site in `dist/`. `npm run lint` type-checks. Code notes are in [CLAUDE.md](CLAUDE.md).

Built with React, TypeScript, Vite, Tailwind CSS and vite-plugin-pwa.

---

<div align="center">
  <p>
    Made by <a href="https://github.com/abdnimit1203"><strong>ABD NIMIT</strong></a> ·
    <a href="https://abdullah-ibne-ali.vercel.app">Portfolio</a>
  </p>
</div>
