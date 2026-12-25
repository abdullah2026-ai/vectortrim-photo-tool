<div align="center">
  <img src="./public/logo-horizontal.svg" alt="VectorTrim by ABD NIMIT" width="320" />

  <h3>Small, private photo, audio and video tools that run in your browser.</h3>

  <p>
    <strong>Works offline</strong> · <strong>Mobile-friendly</strong> · <strong>Installable app</strong> · <strong>Private by default</strong>
  </p>

  <p><a href="https://vectortrim-photo-ab.vercel.app"><strong>Open VectorTrim</strong></a> · <a href="https://youtu.be/pjH-KKTMFUg"><strong>Watch the 90-second tutorial</strong></a></p>
</div>

---

## What this project is

VectorTrim is a personal toolbox: one web app with many small everyday tools, so you do not need a different website for each job. It opens in any browser on a phone or computer and can be installed like an app.

- **A static web app (PWA).** It has no server of its own, no accounts, no ads and no cost to use.
- **Private.** Your files stay on your device. Only the AI tools send a file out, and only when you press their button.
- **Light.** A tool's code runs only when you open that tool, so adding tools barely changes how fast the app starts.

## Tools

| Tool | What it does | Internet |
| :--- | :--- | :--- |
| **JPG / PNG Converter** | Crop, rotate, flip, resize, compress and convert images to PNG, JPG, WebP or ICO. On a phone or tablet, **Take Photo** opens the camera | Not needed |
| **SVG Cropper** | Crop, rotate and flip SVGs and keep them as real vectors | Not needed |
| **Audio Trimmer** | Open an audio file, or a video to take its audio (up to 10 minutes and 500 MB). Cut, fade in/out, join clips with a pause or crossfade, optional voice clean-up (noise cancel), export MP3 / WAV / M4A / OGG | Not needed |
| **Video Trimmer** | Cut a video, make it smaller (1080p / 720p / 480p) or remove the sound; saves MP4, up to 500 MB | Not needed |
| **Document Scanner** | Photograph a paper, mark its four corners, and get a straight, clean page (colour or black and white) as PDF or JPG. Many pages in one PDF | Not needed |
| **Join Photos** | Put half of one photo next to half of another, or join two whole photos | Not needed |
| **Voice Recorder** | Record up to 10 minutes as MP3 and send it straight to the Audio Trimmer | Not needed |
| **Watermark** | Put text or a logo on a photo: drag to place, resize, rotate, fade, or repeat over the whole photo | Not needed |
| **Image to PDF** | Turn photos, or paper pages taken with the camera, into one PDF | Not needed |
| **Batch Images** | Shrink or convert many photos at once and save them as a ZIP | Not needed |
| **QR Code** | Make a QR code for a link, text or Wi-Fi, as PNG or SVG, or scan one with the camera or from a picture | Not needed |
| **Video Downloader** | Shortcut that opens an outside downloader site in a new tab. You can change the link | Needed |
| **Audio to Text** | Turn a voice note, recording or video into text with AI, then summarize or translate it | Needed, with a free key |
| **Image to Text** | Copy the text out of a screenshot, receipt or note with AI, then summarize or translate it | Needed, with a free key |
| **Caption Maker** | Six captions of different kinds that fit a photo's mood, for Facebook or Instagram, in Bangla, Banglish or English | Needed, with a free key |
| **AI Settings** | Add your own Gemini or Groq API key and see how much this browser used. Keys are saved only in your browser | Needed |

The **All Tools** page shows them all as cards. The small icon in a card's corner tells you what the tool needs: a robot for AI, a Wi-Fi sign for internet, a crossed-out Wi-Fi sign for tools that work offline. Every result can be downloaded, and shared straight to other apps where the browser supports it.

Your files are processed on your device and never leave it unless you share them. The AI tools are the exception: they send the sound or image to Gemini or Groq when you press their button, and Google may use what is sent with a free key to improve its products. Once the app has been opened online, the tools marked "Not needed" work without internet. The downloader only opens an outside site, which has its own ads and rules.

Above the footer is a small aquarium to play with: tap the water, throw the ball, or bother the turtle. **Hide aquarium** turns it off.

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
