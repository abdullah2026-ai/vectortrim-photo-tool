# VectorTrim

Personal, daily-use browser tools: small image, audio, video, utility and AI tools, all listed in `src/tools/registry.ts`. Builds to a static site. No backend, no accounts. See README.md for user features and ROADMAP.md for what is done and next.

## Quick start (read this first)
0. Read `WORKLOG.md`: the latest changes, how the Audio Trimmer works, test recipes. Add to it after a change.
1. Find the row for your task below and open only those files. Do not read the whole `src/`.
2. Make the change, then run `npm run lint` and `npm run build` and check it in a browser at 390 px and 1440 px width.
3. Commit locally. Push only when the owner says so: a push to `main` goes live on Vercel at once.

| Task | Open |
| :--- | :--- |
| Add a tool | "Adding a tool" below, plus `src/tools/PdfTool.tsx` as a short example |
| Rename, reorder or recolour a tool | `src/tools/registry.ts` |
| Change one tool | its file in `src/tools/` (`registry.ts` shows which) |
| Image crop, resize, export | `src/App.tsx`, `src/components/CropWorkspace.tsx`, `SettingsPanel.tsx`, `src/utils/exportDispatcher.ts` |
| Audio playback, undo, join, export | `src/audio/AudioStudio.tsx`, `audioEngine.ts` |
| Audio waveform, playhead, zoom | `src/audio/Waveform.tsx` |
| Audio trim buttons and slider | `src/audio/TrimControls.tsx` |
| AI prompts, models, limits | `src/ai/aiClient.ts` |
| Colours, dark mode, fonts | `src/index.css` |
| Header, footer | `src/components/Header.tsx`, `Footer.tsx` |
| Fish, turtle, ball | `src/components/aquariumEngine.ts` (movement), `aquariumArt.ts` (drawings) |
| App name, icons, offline cache | `vite.config.ts`, `index.html`, `public/` |
| What is planned or was refused | `ROADMAP.md` |

## Links
- The turtle's game (own project, `D:\WORK\PROJECTS\finding-ahi`): https://finding-ahiii.abdullah-ibneali152pro.workers.dev/. Its address is `GAME_URL` in `src/components/AquariumTank.tsx`
- Live: https://vectortrim-photo-ab.vercel.app
- Tutorial video: https://youtu.be/pjH-KKTMFUg
- Video, photos and all post texts (owner's computer): `D:\WORK\video-production\FINAL\other\vectortrim-tutorial\`
- To remake the video or photos: `D:\WORK\video-production\projects\personal\vectortrim-tutorial\README.md`

## Commands
- `npm run dev`: http://localhost:3000 (also on the LAN)
- `npm run lint`: type-check (`tsc --noEmit`)
- `npm run build`: static site in `dist/`

There is no test suite. Use npm only (`package-lock.json`).

## Stack
React 19, TypeScript, Vite, Tailwind CSS 4, vite-plugin-pwa, lucide-react icons, mediabunny (audio and video), uqr (makes QR codes), qr (reads them).

## Where things are
| Path | Purpose |
| :--- | :--- |
| `src/App.tsx` | Shows the open tool; also holds the state of the two image tabs, export, toasts |
| `src/tools/registry.ts` | `TOOLS`: every tool with its label, icon and lazy component; the first five are pinned in the header |
| `src/tools/` | One file per tool, plus `AllTools.tsx`, `videoExport.ts`, `useImageList.ts`, `useOneImage.ts` |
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
| `src/components/Aquarium.tsx`, `aquariumEngine.ts`, `aquariumArt.ts` | The aquarium above the footer: plain canvas, still things drawn once, runs only while on screen, can be hidden |
| `src/utils/documentScan.ts`, `src/components/CornerEditor.tsx` | Document Scanner: straightens and cleans a page; corner handles |
| `src/components/buttonStyles.ts` | Shared large button classes |
| `src/utils/fileLoader.ts` | Validates and loads every image (upload, camera, drop, paste) |
| `src/utils/exportDispatcher.ts` | Picks the SVG, raster or ICO export path |
| `src/workers/rasterWorker.ts` | Raster export off the main thread |
| `src/audio/` | Audio tab: `AudioStudio.tsx` (UI; the main Play plays the untouched clip from the playhead, "Play result" plays what Export writes; clean-up always starts off), `TrimControls.tsx` (cut controls under the play button), `audioEngine.ts`, `joinEngine.ts`, `audioEncoder.ts`, `videoAudio.ts` (takes the audio track out of a video), `cleanup/` (RNNoise) |
| `src/downloader/` | Downloader tab: `DownloaderPanel.tsx`, an editable link to an outside site |
| `src/ai/` | AI tools: `aiKeys.ts` (keys in localStorage), `aiClient.ts` (Gemini and Groq calls, model names, prompts), `prepareMedia.ts` (shrinks files before sending), `aiUsage.ts` (counts use in localStorage; Gemini has no way to ask what is left), `AiParts.tsx` (shared UI) |
| `src/index.css` | Theme; dark mode remaps the slate/white scale |

## Adding a tool
1. Add its id to `WorkspaceTab` in `src/types/editor.ts`.
2. Write `src/tools/<Name>Tool.tsx` (default export, takes `ToolProps`) from the shared pieces above.
3. Add it to `TOOLS` in `src/tools/registry.ts`, with a colour (its icon uses it everywhere) and a group (its heading on All Tools). The header, address, All Tools page and lazy loading follow.

Opened tools stay mounted but hidden, so stop playback when `active` is false. Image-only behaviour in `App.tsx` is guarded by `isImageTab`.

## Rules
- Intro texts of a tool: one short, plain sentence. Settings show only after a file is loaded.
- Keep it light: no new dependency unless there is no reasonable way without it.
- Mobile first: 44 px touch targets, 16 px input text on phones (stops iPhone zoom).
- Reuse the shared pieces above instead of copying classes or loaders.
- UI text is English. Dark mode comes from the remapped colours, so use the slate/indigo utilities.
- Every tool must work offline once the app has loaded. Exceptions set `needsInternet`, show `InternetNote` and turn their button off when offline (`useOnlineStatus`).
- Files are processed on the device and never uploaded. Only the AI tools (`src/ai/`) send a file, only after a button press, with a note that says where it goes.

## Decision: the downloader has no server
Browsers cannot fetch video from YouTube, Instagram or Facebook. A Vercel function was rejected: Vercel's fair use rules ban proxies and scrapers, which puts the account at risk, and YouTube often blocks cloud servers. The tab is therefore only a link to an outside site (savefrom.net by default), editable because those sites change address. It cannot be embedded: the site sends `x-frame-options: sameorigin`. Keep `noopener noreferrer` on the link. Do not add a download function on Vercel. Third-party download APIs (Apify) were also rejected by the owner: no outside service, key or cost.

## Decision: AI tools use the owner's own key
The browser calls Gemini and Groq directly (both allow it), so there is no server. The user types the key in AI Settings; it stays in localStorage. Never put a key in the code, a `VITE_` variable or the repo: the built site is public. No ads (the owner's choice) and no other third-party scripts: they could read saved keys. Image generation is left out: no Gemini image model has a free tier (checked December 2026). An AI Photo Studio was built and removed the same day, because the owner does not want to pay per picture. A background changer was turned down too: its AI model is a large download.

Note: vectortrim.vercel.app belongs to someone else (an SVG optimizer for Cricut), not to this project.
