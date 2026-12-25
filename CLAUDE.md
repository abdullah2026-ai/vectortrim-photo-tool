# VectorTrim

Personal, daily-use browser tools: image converter, SVG cropper, audio trimmer, video downloader shortcut. Builds to a static site. No backend, no accounts. See README.md for user features and ROADMAP.md for what is done and next.

## Commands
- `npm run dev`: http://localhost:3000 (also on the LAN)
- `npm run lint`: type-check (`tsc --noEmit`)
- `npm run build`: static site in `dist/`

There is no test suite. Run lint and build, then check the change in a browser at phone and desktop width.

## Stack
React 19, TypeScript, Vite, Tailwind CSS 4, vite-plugin-pwa, lucide-react icons, mediabunny (audio). `@google/genai`, `express`, `dotenv` and `.env.example` are unused leftovers from the AI Studio template.

## Where things are
| Path | Purpose |
| :--- | :--- |
| `src/App.tsx` | Tab switching, image state, paste and undo shortcuts, export, toasts |
| `src/components/Header.tsx` | `TABS` list, the tool switcher |
| `src/components/UploadDropzone.tsx` | Image upload box, Take Photo button |
| `src/components/CropWorkspace.tsx`, `SettingsPanel.tsx` | Image crop area and its settings |
| `src/components/buttonStyles.ts` | Shared large button classes |
| `src/utils/fileLoader.ts` | Validates and loads every image (upload, camera, drop, paste) |
| `src/utils/exportDispatcher.ts` | Picks the SVG, raster or ICO export path |
| `src/workers/rasterWorker.ts` | Raster export off the main thread |
| `src/audio/` | Audio tab: `AudioStudio.tsx` (UI), `audioEngine.ts`, `joinEngine.ts`, `audioEncoder.ts`, `videoAudio.ts` (takes the audio track out of a video), `cleanup/` (RNNoise) |
| `src/downloader/` | Downloader tab: `DownloaderPanel.tsx`, an editable link to an outside site |
| `src/index.css` | Theme; dark mode remaps the slate/white scale |

## Adding a tool
1. Add its id to `WorkspaceTab` in `src/types/editor.ts`.
2. Add it to `TABS` in `Header.tsx`.
3. Lazy-load it in `App.tsx`. Image-only behaviour is guarded by `isImageTab`.

## Rules
- Keep it light: no new dependency unless there is no reasonable way without it.
- Mobile first: 44 px touch targets, 16 px input text on phones (stops iPhone zoom).
- Reuse the shared pieces above instead of copying classes or loaders.
- UI text is English. Dark mode comes from the remapped colours, so use the slate/indigo utilities.
- Every tool must work offline once the app has loaded. The only exception is the downloader, which says "Needs internet" and turns its button off when offline (`useOnlineStatus`).
- Files are processed on the device and never uploaded.

## Decision: the downloader has no server
Browsers cannot fetch video from YouTube, Instagram or Facebook. A Vercel function was rejected: Vercel's fair use rules ban proxies and scrapers, which puts the account at risk, and YouTube often blocks cloud servers. The tab is therefore only a link to an outside site (savefrom.net by default), editable because those sites change address. It cannot be embedded: the site sends `x-frame-options: sameorigin`. Keep `noopener noreferrer` on the link. Do not add a download function on Vercel. Third-party download APIs (Apify) were also rejected by the owner: no outside service, key or cost.

Note: vectortrim.vercel.app belongs to someone else (an SVG optimizer for Cricut), not to this project.
