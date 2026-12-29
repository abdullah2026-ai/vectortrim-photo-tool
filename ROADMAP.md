# VectorTrim roadmap

Personal tool. Everything runs in the browser, mobile-first, and each tool loads only when its tab is opened.

## Done
- JPG / PNG Converter, SVG Cropper
- Audio Trimmer, step 1: waveform, Extract / Delete Selected, From/To time fields, fade in/out, export MP3 / WAV / M4A / OGG with bitrate, bit depth, mono/stereo and file name
- Compact tab bar (only the active tab shows its name), sun/moon theme button, smaller Install button
- Audio clean-up (step 2): Voice clean-up checkbox (off by default), RNNoise noise cancel (on device, ~100 KB, loads only when used), rumble cut, leveler, de-ess, clarity, presets, Before/After switch, Normalize loudness (-14/-16/-18 LUFS)
- Dark theme: charcoal greys (not black), indigo accent with a soft outline glow on buttons; follows device setting on first visit
- Audio join (step 3), kept simple: "Add clip" in the same Audio tab, numbered clip list, each clip trimmed on its own, move up/down, remove, and between two clips a Pause (silent seconds), Crossfade (seconds) or Direct join; fades, clean-up and export work on the joined result
- Phone-safe limits: up to 50 MB per audio file and 10 minutes for all clips together (a decoded minute of stereo takes ~23 MB RAM); only one rendered copy kept for Before/After; 44 px touch targets and 16 px inputs on mobile (no iPhone zoom); clear message for AMR/3GP phone recordings
- Works offline once installed: the noise-cancel model (.wasm) is in the offline cache too
- Audio tab opens videos too: only the audio track is read, so videos can be up to 500 MB (audio files 50 MB); the 10-minute limit applies to both
- Take Photo button (phones and tablets) in the JPG / PNG Converter
- Video Downloader tab: an editable link to an outside downloader site; no server (reasons in CLAUDE.md)
- All Tools page (`#/tools`) and a page address for every tool
- Share button next to every download
- Video Trimmer, Voice Recorder, Watermark, Image to PDF, Batch Images, QR Code
- AI tools with the user's own Gemini or Groq key: Audio to Text, Image to Text, both with summary and Bangla / English translation
- Audio to Text also saves subtitles with times (SRT, Groq only)
- Caption Maker and a count of AI use
- Document Scanner: four corners by hand, clean / black and white / photo look, many pages, PDF or JPG
- Join Photos
- QR Code also scans, with the camera or from a picture
- Flip (left to right, upside down) in the converter and the SVG Cropper
- Aquarium above the footer in place of the reserved ad box; can be hidden
- Audio Trimmer: draggable playhead, trim controls by the play button, waveform zoom (buttons, pinch, Ctrl + wheel), undo/redo for trims, fades, joins and clip order (starts over when a clip is added, replaced or removed, to save phone memory)

## Next
1. Document Scanner: find the four corners by itself. They can still be moved by hand.
2. PDF merge and split: join PDFs, or take some pages out. Adds about 500 KB, loaded only when the tool is opened.

## Maybe later
- AI: receipt to table (items and prices).
- AI: rewrite text in Bangla or English (correct it, shorten it, change the tone).
- Audio: volume per clip, drag to reorder, a whole-timeline waveform for joined clips, FLAC export.
- Currency converter that keeps the last rate for offline use.

## Decided against
- Background changer: its AI model is a large download.
- AI photo studio: no free image model.
- Our own video download server (reasons in CLAUDE.md).

## Keeping it light
Measured on 26/12/2026, compressed: the app starts with about 109 KB of code and styles, against 103 KB before the AI tools, scanner and aquarium were added. The aquarium is another 10 KB. Everything kept for offline use is about 2 MB, against 1.8 MB.
- The aquarium is the only thing that costs power while nothing is happening. It runs only while on screen, draws 30 pictures a second unless someone plays with it, and can be hidden.
- Before adding a tool: load it lazily, avoid a new library, and compare the `index-*.js` size before and after.
