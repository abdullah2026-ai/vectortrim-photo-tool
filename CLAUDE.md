# VectorTrim

Personal, daily-use browser tools: 11 small image, audio, video and utility tools, all listed in `src/tools/registry.ts`. Builds to a static site. No backend, no accounts. See README.md for user features and ROADMAP.md for what is done and next.

## Commands
- `npm run dev`: http://localhost:3000 (also on the LAN)
- `npm run lint`: type-check (`tsc --noEmit`)
- `npm run build`: static site in `dist/`

There is no test suite. Run lint and build, then check the change in a browser at phone and desktop width.

## Stack
React 19, TypeScript, Vite, Tailwind CSS 4, vite-plugin-pwa, lucide-react icons, mediabunny (audio and video), uqr (QR codes). `@google/genai`, `express`, `dotenv` and `.env.example` are unused leftovers from the AI Studio template.

## Where things are
| Path | Purpose |
| :--- | :--- |
| `src/App.tsx` | Shows the open tool; also holds the state of the two image tabs, export, toasts |
| `src/tools/registry.ts` | `TOOLS`: every tool with its label, icon and lazy component; the first four are pinned in the header |
| `src/tools/` | One file per tool, plus `AllTools.tsx`, `videoExport.ts`, `youtube.ts`, `useImageList.ts` |
| `src/hooks/useHashRoute.ts` | The page address (`#/watermark`, `#/tools`); home is the converter |
| `src/components/Header.tsx` | Pinned tools, the open one, All Tools |
| `src/components/FilePicker.tsx` | `FileDropzone` and `PickButtons` (choose file, Take Photo) |
| `src/components/ToolUi.tsx` | `ToolCard`, `ToolWorkspace`, `Slider`, `Choice`, `Field`, `InternetNote` |
| `src/components/TimeField.tsx` | Typed time box with range checks (audio and video trimmers) |
| `src/components/ResultActions.tsx`, `ShareButton.tsx` | Download and Share for a result |
| `src/utils/fileOutput.ts` | Names, downloads and share support of result files |
| `src/utils/pdfWriter.ts`, `zipWriter.ts` | Small writers, no library |
| `src/components/UploadDropzone.tsx` | Image upload box of the two image tabs |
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
2. Write `src/tools/<Name>Tool.tsx` (default export, takes `ToolProps`) from the shared pieces above.
3. Add it to `TOOLS` in `src/tools/registry.ts`. The header, address, All Tools page and lazy loading follow.

Opened tools stay mounted but hidden, so stop playback when `active` is false. Image-only behaviour in `App.tsx` is guarded by `isImageTab`.

## Rules
- Keep it light: no new dependency unless there is no reasonable way without it.
- Mobile first: 44 px touch targets, 16 px input text on phones (stops iPhone zoom).
- Reuse the shared pieces above instead of copying classes or loaders.
- UI text is English. Dark mode comes from the remapped colours, so use the slate/indigo utilities.
- Every tool must work offline once the app has loaded. Exceptions set `needsInternet`, show `InternetNote` and turn their button off when offline (`useOnlineStatus`).
- Files are processed on the device and never uploaded.

## Decision: the downloader has no server
Browsers cannot fetch video from YouTube, Instagram or Facebook. A Vercel function was rejected: Vercel's fair use rules ban proxies and scrapers, which puts the account at risk, and YouTube often blocks cloud servers. The tab is therefore only a link to an outside site (savefrom.net by default), editable because those sites change address. It cannot be embedded: the site sends `x-frame-options: sameorigin`. Keep `noopener noreferrer` on the link. Do not add a download function on Vercel. Third-party download APIs (Apify) were also rejected by the owner: no outside service, key or cost.

Note: vectortrim.vercel.app belongs to someone else (an SVG optimizer for Cricut), not to this project.
