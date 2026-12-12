# VectorTrim roadmap

Personal tool. Everything runs in the browser, mobile-first, and each tool loads only when its tab is opened.

## Done
- JPG / PNG Converter, SVG Cropper
- Audio Trimmer, step 1: waveform, Extract / Delete Selected, From/To time fields, fade in/out, export MP3 / WAV / M4A / OGG with bitrate, bit depth, mono/stereo and file name
- Compact tab bar (only the active tab shows its name), sun/moon theme button, smaller Install button

## Next: Audio
1. **Clean-up (step 2)**: one "Voice clean-up" checkbox, off by default so songs are never touched.
   - Noise cancel with level 0-100% (RNNoise, open-source, runs on device, no API or limits)
   - Rumble cut (high-pass), De-ess, Leveler (compressor), Clarity (presence EQ)
   - Presets: Light / Voice clean / Podcast; A/B "before / after" listen
   - Normalize loudness as its own checkbox (safe for songs)
   - Export button shows "Voice clean ON" when active
2. **Join (step 3)**: several clips, each trimmed on its own, drag to reorder, per-clip volume, crossfade length, optional gap.
3. Maybe: undo/redo for the selection, waveform zoom for long songs, FLAC export.

## Later
- **Dark theme**: the toggle already stores the choice in `data-theme` on `<html>`; the dark colour palette still has to be built.
- **Video tab**: trim / convert short videos.
- **Downloader (YouTube / Instagram)**: cannot be browser-only (those sites block cross-site fetches), needs a small server. Decide hosting before starting.
