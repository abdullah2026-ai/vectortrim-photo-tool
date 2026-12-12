# VectorTrim roadmap

Personal tool. Everything runs in the browser, mobile-first, and each tool loads only when its tab is opened.

## Done
- JPG / PNG Converter, SVG Cropper
- Audio Trimmer, step 1: waveform, Extract / Delete Selected, From/To time fields, fade in/out, export MP3 / WAV / M4A / OGG with bitrate, bit depth, mono/stereo and file name
- Compact tab bar (only the active tab shows its name), sun/moon theme button, smaller Install button
- Audio clean-up (step 2): Voice clean-up checkbox (off by default), RNNoise noise cancel (on device, ~100 KB, loads only when used), rumble cut, leveler, de-ess, clarity, presets, Before/After switch, Normalize loudness (-14/-16/-18 LUFS)
- Dark theme: charcoal greys (not black), indigo accent with a soft outline glow on buttons; follows device setting on first visit

## Next: Audio
1. **Join (step 3)**: several clips in one list, each trimmed on its own, drag to reorder, per-clip volume, and between every two clips a choice of crossfade or a silent pause (seconds).
2. Maybe: undo/redo for the selection, waveform zoom for long songs, FLAC export.

## Later
- **Video tab**: trim / convert short videos.
- **Downloader (YouTube / Instagram)**: cannot be browser-only (those sites block cross-site fetches), needs a small server. Decide hosting before starting.
