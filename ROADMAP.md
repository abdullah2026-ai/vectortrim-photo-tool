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
- Caption Maker and a count of AI use
- Document Scanner: four corners by hand, clean / black and white / photo look, many pages, PDF or JPG
- Join Photos
- QR Code also scans, with the camera or from a picture
- Flip (left to right, upside down) in the converter and the SVG Cropper
- Aquarium above the footer in place of the reserved ad box; can be hidden

## Next: Audio
1. Maybe: per-clip volume, drag to reorder, a whole-timeline waveform for joined clips.
2. Maybe: undo/redo for the selection, waveform zoom for long songs, FLAC export.

## Later
- Document Scanner: find the corners by itself.
- Maybe, AI: receipt to table, rewriting text.
- Maybe: PDF merge / split (adds about 500 KB), currency converter with the last rate kept offline.
