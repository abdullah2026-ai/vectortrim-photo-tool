# Work log

For the next AI session: read this instead of the code or the git history. Newest first. Keep it short: what changed, where, and what was learned. Plans are in ROADMAP.md, rules in CLAUDE.md.

## State on 29/12/2026
- Everything up to commit `d51c305` is pushed and live.
- Not pushed yet: this log, and Audio to Text with SRT and smaller uploads (tested with a fake Groq answer, not with real Bangla speech).
- Not tried on a real phone yet: dragging the playhead with a finger, zoom with two fingers.
- Offered, not approved: one slider with two thumbs in the Video Trimmer (reuse `RangeBar` from `src/audio/TrimControls.tsx`), opening files from the phone's Share menu (Android only), choosing the pinned tools.
- Seen, left as it is: at 768 px the header tools sit about 46 px right of the middle; on phones the last card of Photos and Documents stands alone.

## 29/12/2026
| Change | Where |
| :--- | :--- |
| Audio to Text: subtitle file (SRT) with times. Groq only, same single request (`verbose_json`); long pieces are split at 60 characters or 6 s | `subtitles.ts` (`toSrt`), `aiClient.ts` (`transcribe`), `AudioTextTool.tsx` |
| Audio to Text: sound over 1.5 MB is shrunk to a small MP3 on the device before sending (10.6 MB WAV became 0.24 MB) | `prepareMedia.ts` (`prepareAudio`) |
| Playhead can be dragged; tap or drag on the waveform moves it and never changes the trim | `Waveform.tsx` (`beginDrag`, `applyDrag`), `AudioStudio.tsx` (`handleScrub`, `seekTo`) |
| Extract / Delete, Start here, End here, slider, From / To, Check end, Play result: under the play button | `TrimControls.tsx` |
| Clean-up and Normalize always start off; only the slider values are remembered | `AudioStudio.tsx` (`loadSwitchedOff`, `switchProcessingOff`) |
| Zoom: buttons, two fingers, Ctrl + wheel, bar under the waveform to move along | `Waveform.tsx` (`view`, `setView`, `zoomAround`) |
| Undo / redo | `AudioStudio.tsx` (`remember`, `stepHistory`, `forgetHistory`) |
| Header tools centred, open tool purple with white text | `Header.tsx` |
| Each tool's icon in its own colour | `ToolBadge` in `ToolUi.tsx`, `toolColor` in `App.tsx`, `color` in `registry.ts` |
| Settings show only after a file is loaded | `App.tsx`, `AudioStudio.tsx` |
| All Tools in four groups; only tools that need internet are marked | `AllTools.tsx`, `group` in `registry.ts` |

## How the Audio Trimmer works
- **Two kinds of playback** (`PlayKind`). `source`: the big round button, the untouched clip from the playhead, also outside the selection. `result`: "Play result", what Export writes, with fades and clean-up.
- **`cursor` is a time on the selected clip**, not in the result. Convert with `sourceTimeToResult` / `resultTimeToSource`.
- `heardPosition` subtracts the speaker delay (Bluetooth), so "End here" lands on what was heard.
- Changing the trim does not stop `source` playback, only `result`.
- **One press is one undo step**: `gestureRef` counts pointerdown, keydown and click. A new kind of edit must call `remember()` before it changes state. Adding, replacing or removing a clip clears the history, because old audio would fill a phone's memory.
- `Waveform` has `key={activeClip?.id}`: zoom starts over with another clip. During a drag use `viewRef`, not `view` (state is one render late).

## Testing without wasting time
- `agent-browser` at 390 and 1440 px; `npm run dev` first. Tool address: `http://localhost:3000/#/audio`.
- Test sound: `ffmpeg -f lavfi -i "sine=frequency=300:duration=20" tone.wav`. Load it with `agent-browser upload "input[aria-label='Upload audio or video file']" <full path>`; images: `input[aria-label='Upload SVG or image file']`.
- Read numbers with one `eval` (clock, From, To, positions) and take a screenshot only at the end.
- Two fingers: send `PointerEvent`s with `pointerType: 'touch'`, after replacing `Element.prototype.setPointerCapture` with an empty function.
- The dev server sometimes keeps an old copy after a script edits a file twice in a row: save the file again before looking for a bug.
- Live check after a push takes about 20 seconds: compare the `assets/index-*.js` name on the live site.
