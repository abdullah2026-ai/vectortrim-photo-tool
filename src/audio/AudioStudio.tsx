import {AudioLines, Download, FileAudio, Loader2, Pause, Play, Redo2, RotateCcw, RotateCw, Trash2, Undo2, Upload} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {PRIMARY_BUTTON} from '../components/buttonStyles';
import {ShareButton} from '../components/ShareButton';
import {ICON_BUTTON, ToolBadge} from '../components/ToolUi';
import type {ToolProps} from '../tools/registry';
import {downloadFile, toFile} from '../utils/fileOutput';
import {formatBytes} from '../utils/formatters';
import {
  applyFades,
  decodeAudioFile,
  estimateAudioBytes,
  formatAudioTime,
  getAudioContext,
  MAX_TOTAL_SECONDS,
  resultTimeToSource,
  sourceTimeToResult,
  tooLongMessage,
} from './audioEngine';
import {detectSupportedFormats, encodeAudioBuffer} from './audioEncoder';
import {AudioSettingsPanel} from './AudioSettingsPanel';
import type {AudioEditSettings, AudioExportSettings, AudioFormat} from './audioTypes';
import {getAudioFormatInfo} from './audioTypes';
import {TrimControls} from './TrimControls';
import {Waveform} from './Waveform';
import {ClipList} from './ClipList';
import type {AudioClip, ClipJoin, ClipTrim} from './joinEngine';
import {DEFAULT_JOIN, computeLayout, renderJoined} from './joinEngine';
import {applyCleanup, applyNormalize} from './cleanup/cleanupChain';
import type {CleanupSettings, NormalizeSettings} from './cleanup/cleanupTypes';
import {DEFAULT_CLEANUP, DEFAULT_NORMALIZE, isCleanupActive} from './cleanup/cleanupTypes';

const ACCEPT =
  'audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.flac,.webm,.mp4,.mov,.mkv,.amr,.3gp';

const DEFAULT_EDIT: AudioEditSettings = {
  mode: 'extract',
  start: 0,
  end: 0,
  fadeIn: false,
  fadeInSeconds: 1,
  fadeOut: false,
  fadeOutSeconds: 1,
};

const CLEANUP_KEY = 'vectortrim-audio-cleanup';
const NORMALIZE_KEY = 'vectortrim-audio-normalize';

function loadStored<T extends object>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? {...fallback, ...(JSON.parse(raw) as Partial<T>)} : fallback;
  } catch {
    return fallback;
  }
}

/** Remembers the sliders, but processing always starts off: it runs only after the user turns it on. */
function loadSwitchedOff<T extends {enabled: boolean}>(key: string, fallback: T): T {
  return {...loadStored(key, fallback), enabled: false};
}

function saveStored(key: string, value: object) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage unavailable: settings just won't persist
  }
}

interface RenderedPair {
  key: string;
  /** What Export writes: trim → clean-up → normalize → fades. Only one rendered copy is kept, to save phone memory. */
  after: AudioBuffer;
}

function totalSeconds(clips: AudioClip[]): number {
  return clips.reduce((sum, c) => sum + c.audio.duration, 0);
}

/** 'source' plays the whole clip untouched, to find a spot. 'result' plays what Export writes. */
type PlayKind = 'source' | 'result';

interface Playback {
  node: AudioBufferSourceNode;
  kind: PlayKind;
  startedAt: number;
  offset: number;
  /** Where playback stops by itself, on the same timeline as offset */
  stopAt: number;
}

/** What Undo brings back. Clips that were added, removed or replaced are not kept: their sound fills a phone's memory. */
interface Snapshot {
  clips: AudioClip[];
  joins: ClipJoin[];
  fades: Pick<AudioEditSettings, 'fadeIn' | 'fadeInSeconds' | 'fadeOut' | 'fadeOutSeconds'>;
  activeId: string | null;
}

function snapshotKey({clips, joins, fades}: Snapshot): string {
  return JSON.stringify([clips.map((c) => [c.id, c.trim]), joins, fades]);
}

const MAX_UNDO = 100;
const MIN_SELECTION = 0.05;
const SKIP_SECONDS = 5;
const CHECK_SECONDS = 2;

/** Position being heard now. Speakers, above all Bluetooth, lag behind the audio clock. */
function heardPosition(pb: Playback): number {
  const ctx = getAudioContext();
  const elapsed = ctx.currentTime - pb.startedAt - (ctx.outputLatency || 0);
  return Math.min(pb.stopAt, pb.offset + Math.max(0, elapsed));
}

let clipCounter = 0;
function newClipId(): string {
  clipCounter += 1;
  return `clip-${Date.now().toString(36)}-${clipCounter}`;
}

export default function AudioStudio({active, onToast, incomingAudio}: ToolProps) {
  const [clips, setClips] = useState<AudioClip[]>([]);
  /** joins[i] connects clips[i] and clips[i + 1] */
  const [joins, setJoins] = useState<ClipJoin[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [fades, setFades] = useState({
    fadeIn: DEFAULT_EDIT.fadeIn,
    fadeInSeconds: DEFAULT_EDIT.fadeInSeconds,
    fadeOut: DEFAULT_EDIT.fadeOut,
    fadeOutSeconds: DEFAULT_EDIT.fadeOutSeconds,
  });
  const addInputRef = useRef<HTMLInputElement | null>(null);

  // The waveform and Trim panel always show the selected clip; fades apply to the whole result
  const activeClip = clips.find((c) => c.id === activeId) ?? clips[0] ?? null;
  const audio = activeClip?.audio ?? null;
  const edit: AudioEditSettings = activeClip ? {...activeClip.trim, ...fades} : DEFAULT_EDIT;
  const layout = useMemo(() => computeLayout(clips, joins), [clips, joins]);
  const activeSegment = layout.segments.find((seg) => seg.clipId === activeClip?.id) ?? null;

  /** Writes trim fields to the selected clip and fade fields to the shared fades */
  const setEdit = useCallback(
    (next: AudioEditSettings) => {
      const trim: ClipTrim = {mode: next.mode, start: next.start, end: next.end};
      setClips((prev) => prev.map((c) => (c.id === (activeClip?.id ?? '') ? {...c, trim} : c)));
      setFades({
        fadeIn: next.fadeIn,
        fadeInSeconds: next.fadeInSeconds,
        fadeOut: next.fadeOut,
        fadeOutSeconds: next.fadeOutSeconds,
      });
    },
    [activeClip?.id],
  );
  const [exportSettings, setExportSettings] = useState<AudioExportSettings>({
    format: 'mp3',
    bitrate: 320,
    wavBitDepth: 16,
    channels: 'stereo',
    filename: 'vectortrim-audio',
  });
  const [supported, setSupported] = useState<Record<AudioFormat, boolean> | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [playing, setPlaying] = useState<PlayKind | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  /** Paused playhead on the selected clip's own timeline, in seconds */
  const [cursor, setCursor] = useState(0);
  const [cleanup, setCleanup] = useState<CleanupSettings>(() => loadSwitchedOff(CLEANUP_KEY, DEFAULT_CLEANUP));
  const [normalize, setNormalize] = useState<NormalizeSettings>(() =>
    loadSwitchedOff(NORMALIZE_KEY, DEFAULT_NORMALIZE),
  );
  /** Clean-up progress 0..1 while processing, null when idle */
  const [processing, setProcessing] = useState<number | null>(null);
  /** A/B: play the untouched trim instead of the cleaned one */
  const [listenBefore, setListenBefore] = useState(false);
  const renderedRef = useRef<RenderedPair | null>(null);
  const listenBeforeRef = useRef(listenBefore);
  listenBeforeRef.current = listenBefore;

  const inputRef = useRef<HTMLInputElement | null>(null);
  const playbackRef = useRef<Playback | null>(null);
  /** Rises on every start and stop, so a slow start that was overtaken gives up */
  const playTokenRef = useRef(0);
  const cursorRef = useRef(cursor);
  cursorRef.current = cursor;
  const activeIdRef = useRef(activeClip?.id ?? null);
  activeIdRef.current = activeClip?.id ?? null;
  const audioRef = useRef(audio);
  audioRef.current = audio;
  const editRef = useRef(edit);
  editRef.current = edit;
  const segmentRef = useRef(activeSegment);
  segmentRef.current = activeSegment;

  useEffect(() => {
    let cancelled = false;
    void detectSupportedFormats().then((result) => {
      if (!cancelled) setSupported(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Playhead on the selected clip's waveform; hidden while another clip is playing */
  const getPlayheadTime = useCallback(() => {
    const pb = playbackRef.current;
    const source = audioRef.current;
    const seg = segmentRef.current;
    if (!pb || !source || !seg) return null;
    if (pb.kind === 'source') return heardPosition(pb);
    const t = heardPosition(pb) - seg.start;
    if (t < 0 || t > seg.duration) return null;
    return resultTimeToSource(t, editRef.current, source.duration);
  }, []);

  const moveCursor = useCallback((time: number) => {
    cursorRef.current = time;
    setCursor(time);
  }, []);

  const stopPlayback = useCallback(
    (keepPosition = true) => {
      playTokenRef.current += 1;
      const pb = playbackRef.current;
      if (pb) {
        const position = keepPosition ? getPlayheadTime() : null;
        pb.node.onended = null;
        try {
          pb.node.stop();
        } catch {
          // already stopped
        }
        if (position !== null) moveCursor(position);
        playbackRef.current = null;
      }
      setPlaying(null);
    },
    [getPlayheadTime, moveCursor],
  );

  useEffect(() => () => stopPlayback(false), [stopPlayback]);

  useEffect(() => saveStored(CLEANUP_KEY, cleanup), [cleanup]);
  useEffect(() => saveStored(NORMALIZE_KEY, normalize), [normalize]);

  useEffect(() => {
    if (!active && playbackRef.current) stopPlayback(true);
  }, [active, stopPlayback]);

  const duration = audio?.duration ?? 0;
  const resultDuration = layout.total;

  const processingActive = isCleanupActive(cleanup) || normalize.enabled;

  /** Builds (or reuses) the before/after pair for the current settings. */
  const clipsRef = useRef(clips);
  clipsRef.current = clips;
  const joinsRef = useRef(joins);
  joinsRef.current = joins;

  const historyRef = useRef<{undo: Snapshot[]; redo: Snapshot[]}>({undo: [], redo: []});
  const [historySize, setHistorySize] = useState({undo: 0, redo: 0});
  /** Rises with every press or click of a finger, mouse button or key: all changes of one drag are one undo step */
  const gestureRef = useRef(0);
  const rememberedGestureRef = useRef(-1);
  useEffect(() => {
    const onPress = (e: Event) => {
      if (!(e instanceof KeyboardEvent && e.repeat)) gestureRef.current += 1;
    };
    window.addEventListener('pointerdown', onPress, true);
    window.addEventListener('keydown', onPress, true);
    window.addEventListener('click', onPress, true);
    return () => {
      window.removeEventListener('pointerdown', onPress, true);
      window.removeEventListener('keydown', onPress, true);
      window.removeEventListener('click', onPress, true);
    };
  }, []);

  const takeSnapshot = useCallback((): Snapshot => {
    const {fadeIn, fadeInSeconds, fadeOut, fadeOutSeconds} = editRef.current;
    return {
      clips: clipsRef.current,
      joins: joinsRef.current,
      fades: {fadeIn, fadeInSeconds, fadeOut, fadeOutSeconds},
      activeId: activeIdRef.current,
    };
  }, []);

  const showHistorySize = useCallback(() => {
    setHistorySize({undo: historyRef.current.undo.length, redo: historyRef.current.redo.length});
  }, []);

  /** Call before a change that Undo should take back */
  const remember = useCallback(() => {
    if (rememberedGestureRef.current === gestureRef.current) return;
    rememberedGestureRef.current = gestureRef.current;
    const {undo} = historyRef.current;
    historyRef.current = {undo: [...undo, takeSnapshot()].slice(-MAX_UNDO), redo: []};
    showHistorySize();
  }, [showHistorySize, takeSnapshot]);

  const forgetHistory = useCallback(() => {
    historyRef.current = {undo: [], redo: []};
    rememberedGestureRef.current = -1;
    showHistorySize();
  }, [showHistorySize]);

  const getRendered = useCallback(async (): Promise<RenderedPair | null> => {
    const currentClips = clipsRef.current;
    const currentJoins = joinsRef.current;
    if (currentClips.length === 0) return null;
    const fadeEdit = editRef.current;
    const channels = exportSettings.channels;
    const cleanActive = isCleanupActive(cleanup);
    const key = JSON.stringify({
      clips: currentClips.map((c) => [c.id, c.trim.mode, c.trim.start, c.trim.end]),
      joins: currentClips.length > 1 ? currentJoins : null,
      fades: [fadeEdit.fadeIn, fadeEdit.fadeInSeconds, fadeEdit.fadeOut, fadeEdit.fadeOutSeconds],
      channels,
      cleanup: cleanActive ? cleanup : null,
      normalize: normalize.enabled ? normalize.target : null,
    });
    const cached = renderedRef.current;
    if (cached && cached.key === key) return cached;

    // Join first (no fades), then clean-up → normalize → fades over the whole result
    const joined = renderJoined(currentClips, currentJoins, channels);
    renderedRef.current = null; // let the old result be freed before making a new one
    let after = joined;
    if (cleanActive || normalize.enabled) {
      setProcessing(0);
      try {
        const cleaned = cleanActive ? await applyCleanup(joined, cleanup, (p) => setProcessing(p)) : joined;
        after = await applyNormalize(cleaned, normalize);
      } finally {
        setProcessing(null);
      }
    }
    after = applyFades(after, fadeEdit);
    const pair = {key, after};
    renderedRef.current = pair;
    return pair;
  }, [cleanup, exportSettings.channels, normalize]);

  const startNode = useCallback(
    (kind: PlayKind, buffer: AudioBuffer, offset: number, stopAt: number) => {
      const ctx = getAudioContext();
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.connect(ctx.destination);
      node.onended = () => {
        // The playhead stays exactly where the sound ended, whatever the speaker delay
        if (playbackRef.current) playbackRef.current.offset = playbackRef.current.stopAt;
        const position = getPlayheadTime();
        playbackRef.current = null;
        setPlaying(null);
        if (position !== null) moveCursor(position);
      };
      node.start(0, offset, Math.max(0, stopAt - offset));
      playbackRef.current = {node, kind, startedAt: ctx.currentTime, offset, stopAt};
      setPlaying(kind);
    },
    [getPlayheadTime, moveCursor],
  );

  /** Plays the whole clip untouched, also outside the selection */
  const playSource = useCallback(
    async (from: number, to?: number) => {
      stopPlayback(false);
      const token = playTokenRef.current;
      const source = audioRef.current;
      if (!source) return;
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') await ctx.resume();
      if (token !== playTokenRef.current) return;
      const stopAt = Math.min(source.duration, to ?? source.duration);
      startNode('source', source.buffer, from >= stopAt - 0.02 ? 0 : Math.max(0, from), stopAt);
    },
    [startNode, stopPlayback],
  );

  const playResult = useCallback(
    async (from: number, seconds?: number) => {
      if (clipsRef.current.length === 0) return;
      stopPlayback(false);
      const token = playTokenRef.current;
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') await ctx.resume();
      let pair: RenderedPair | null;
      try {
        pair = await getRendered();
      } catch (err) {
        onToast('error', err instanceof Error ? `Clean-up failed: ${err.message}` : 'Clean-up failed.');
        return;
      }
      if (!pair || token !== playTokenRef.current) return;
      // "Before" is rebuilt only while listening to it (cheap, no clean-up) and dropped after
      const rendered = listenBeforeRef.current
        ? applyFades(renderJoined(clipsRef.current, joinsRef.current, exportSettings.channels), editRef.current)
        : pair.after;
      const offset = from >= rendered.duration - 0.02 ? 0 : Math.max(0, from);
      startNode('result', rendered, offset, Math.min(rendered.duration, offset + (seconds ?? rendered.duration)));
    },
    [exportSettings.channels, getRendered, onToast, startNode, stopPlayback],
  );

  /** Playhead as a position in the result; the start of this clip when the playhead is on a cut part or at the end */
  const cursorInResult = useCallback(() => {
    const seg = segmentRef.current;
    const source = audioRef.current;
    if (!seg || !source) return 0;
    const local = sourceTimeToResult(cursorRef.current, editRef.current, source.duration);
    return seg.start + (local === null || local >= seg.duration - 0.2 ? 0 : local);
  }, []);

  const togglePlay = useCallback(() => {
    if (processing !== null) return;
    if (playbackRef.current) stopPlayback(true);
    else void playSource(cursorRef.current);
  }, [playSource, processing, stopPlayback]);

  const togglePlayResult = useCallback(() => {
    if (processing !== null) return;
    if (playbackRef.current?.kind === 'result') {
      stopPlayback(true);
      return;
    }
    stopPlayback(true);
    void playResult(cursorInResult());
  }, [cursorInResult, playResult, processing, stopPlayback]);

  /** Plays the seconds around the cut: up to the end of the kept part, or across the place where a part was removed */
  const checkCut = useCallback(() => {
    if (processing !== null) return;
    const {mode, start, end} = editRef.current;
    if (mode === 'extract') {
      void playSource(Math.max(start, end - CHECK_SECONDS), end);
      return;
    }
    const before = Math.min(start, CHECK_SECONDS);
    void playResult((segmentRef.current?.start ?? 0) + start - before, before + CHECK_SECONDS);
  }, [playResult, playSource, processing]);

  /** Moves the playhead; sound that was playing goes on from the new place */
  const seekTo = useCallback(
    (time: number) => {
      const target = Math.max(0, Math.min(audioRef.current?.duration ?? 0, time));
      const wasPlaying = playbackRef.current !== null;
      stopPlayback(false);
      moveCursor(target);
      if (wasPlaying) void playSource(target);
    },
    [moveCursor, playSource, stopPlayback],
  );

  const skip = useCallback(
    (seconds: number) => seekTo((getPlayheadTime() ?? cursorRef.current) + seconds),
    [getPlayheadTime, seekTo],
  );

  const resumeAfterScrubRef = useRef(false);
  const handleScrub = useCallback(
    (time: number, phase: 'start' | 'move' | 'end') => {
      if (phase === 'start') {
        resumeAfterScrubRef.current = playbackRef.current !== null;
        stopPlayback(false);
      }
      moveCursor(time);
      if (phase === 'end' && resumeAfterScrubRef.current) void playSource(time);
    },
    [moveCursor, playSource, stopPlayback],
  );

  /** Switch between original and cleaned at the same moment, so the difference is easy to hear */
  const toggleBeforeAfter = useCallback(() => {
    const next = !listenBeforeRef.current;
    listenBeforeRef.current = next;
    setListenBefore(next);
    const pb = playbackRef.current;
    if (pb?.kind === 'result') void playResult(heardPosition(pb));
  }, [playResult]);

  // Changing clean-up settings pauses the preview; the next Play re-processes
  const updateCleanup = useCallback(
    (next: CleanupSettings) => {
      if (playbackRef.current) stopPlayback(true);
      setCleanup(next);
    },
    [stopPlayback],
  );
  const updateNormalize = useCallback(
    (next: NormalizeSettings) => {
      if (playbackRef.current) stopPlayback(true);
      setNormalize(next);
    },
    [stopPlayback],
  );

  const switchProcessingOff = useCallback(() => {
    setCleanup((prev) => ({...prev, enabled: false}));
    setNormalize((prev) => ({...prev, enabled: false}));
  }, []);

  const handleFile = useCallback(
    async (file: File): Promise<number | null> => {
      stopPlayback(false);
      setIsLoading(true);
      try {
        const loaded = await decodeAudioFile(file);
        const clip: AudioClip = {id: newClipId(), audio: loaded, trim: {mode: 'extract', start: 0, end: loaded.duration}};
        const replaceId = clipsRef.current.length > 0 ? (activeClip?.id ?? null) : null;
        const others = clipsRef.current.filter((c) => c.id !== replaceId);
        if (totalSeconds(others) + loaded.duration > MAX_TOTAL_SECONDS) {
          onToast('error', tooLongMessage(loaded.originalName));
          return null;
        }
        if (replaceId) {
          setClips((prev) => prev.map((c) => (c.id === replaceId ? clip : c)));
        } else {
          setClips([clip]);
          setJoins([]);
        }
        setActiveId(clip.id);
        forgetHistory();
        moveCursor(0);
        if (replaceId) {
          switchProcessingOff();
          onToast('info', `Replaced with ${loaded.originalName}`);
          return loaded.duration;
        }
        setExportSettings((prev) => {
          const wanted = loaded.suggestedFormat;
          const format = supported && !supported[wanted] ? 'mp3' : wanted;
          const info = getAudioFormatInfo(format);
          return {
            ...prev,
            format,
            bitrate: info.lossy ? info.defaultBitrate : prev.bitrate,
            channels: loaded.buffer.numberOfChannels > 1 ? prev.channels : 'mono',
            filename: `${loaded.baseName}-trimmed`,
          };
        });
        onToast('info', `Loaded ${loaded.originalName}`);
        return loaded.duration;
      } catch (err) {
        onToast('error', err instanceof Error ? err.message : 'Could not open that audio file.');
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [activeClip?.id, forgetHistory, moveCursor, onToast, stopPlayback, supported, switchProcessingOff],
  );

  /** Appends clips to join after the existing ones */
  const addClips = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      const startedEmpty = clipsRef.current.length === 0;
      let firstSeconds = 0;
      // (if the first file fails, the rest are retried as a fresh start)
      if (startedEmpty) {
        // Nothing loaded yet: the first file sets up format and filename as a normal open
        const opened = await handleFile(files[0]);
        files = files.slice(1);
        if (opened === null) return addClips(files);
        firstSeconds = opened;
        if (files.length === 0) return;
      }
      stopPlayback(false);
      setIsLoading(true);
      const added: AudioClip[] = [];
      // clipsRef may not include the just-opened first clip yet
      let total = startedEmpty ? firstSeconds : totalSeconds(clipsRef.current);
      for (const file of files) {
        try {
          const loaded = await decodeAudioFile(file);
          if (total + loaded.duration > MAX_TOTAL_SECONDS) {
            onToast('error', tooLongMessage(loaded.originalName));
            continue;
          }
          total += loaded.duration;
          added.push({id: newClipId(), audio: loaded, trim: {mode: 'extract', start: 0, end: loaded.duration}});
        } catch (err) {
          onToast('error', err instanceof Error ? err.message : `Could not open ${file.name}.`);
        }
      }
      setIsLoading(false);
      if (added.length === 0) return;
      // clipsRef may not have re-rendered yet right after the first open
      const hadClips = startedEmpty ? 1 : clipsRef.current.length;
      setClips((prev) => [...prev, ...added]);
      setJoins((prev) => [...prev, ...added.slice(hadClips === 0 ? 1 : 0).map(() => ({...DEFAULT_JOIN}))]);
      setActiveId(added[added.length - 1].id);
      forgetHistory();
      moveCursor(0);
      if (hadClips > 0) {
        setExportSettings((prev) =>
          prev.filename.endsWith('-trimmed') ? {...prev, filename: prev.filename.replace(/-trimmed$/, '-joined')} : prev,
        );
      }
      onToast('info', added.length === 1 ? `Added ${added[0].audio.originalName}` : `Added ${added.length} clips`);
    },
    [forgetHistory, handleFile, moveCursor, onToast, stopPlayback],
  );

  const selectClip = useCallback(
    (id: string) => {
      stopPlayback(false);
      setActiveId(id);
      moveCursor(clipsRef.current.find((c) => c.id === id)?.trim.start ?? 0);
    },
    [moveCursor, stopPlayback],
  );

  const moveClip = useCallback(
    (id: string, direction: -1 | 1) => {
      stopPlayback(true);
      remember();
      setClips((prev) => {
        const i = prev.findIndex((c) => c.id === id);
        const j = i + direction;
        if (i < 0 || j < 0 || j >= prev.length) return prev;
        const next = [...prev];
        [next[i], next[j]] = [next[j], next[i]];
        return next;
      });
    },
    [remember, stopPlayback],
  );

  const removeClip = useCallback(
    (id: string) => {
      stopPlayback(false);
      moveCursor(0);
      const i = clipsRef.current.findIndex((c) => c.id === id);
      if (i < 0) return;
      const remaining = clipsRef.current.filter((c) => c.id !== id);
      renderedRef.current = null;
      forgetHistory();
      setClips(remaining);
      // Drop the join that touched the removed clip
      setJoins((prev) => prev.filter((_, k) => k !== (i === 0 ? 0 : i - 1)));
      if (activeId === id || !remaining.some((c) => c.id === activeId)) {
        setActiveId(remaining[Math.min(i, remaining.length - 1)]?.id ?? null);
      }
    },
    [activeId, forgetHistory, moveCursor, stopPlayback],
  );

  const updateJoin = useCallback(
    (index: number, join: ClipJoin) => {
      if (playbackRef.current) stopPlayback(true);
      remember();
      setJoins((prev) => prev.map((j, k) => (k === index ? join : j)));
    },
    [remember, stopPlayback],
  );

  const clearAudio = () => {
    stopPlayback(false);
    renderedRef.current = null;
    setClips([]);
    setJoins([]);
    setActiveId(null);
    forgetHistory();
    moveCursor(0);
    switchProcessingOff();
  };

  // The untouched clip can keep playing while the cut changes; the result cannot. The playhead stays put.
  const applyEdit = useCallback(
    (next: AudioEditSettings) => {
      if (playbackRef.current?.kind === 'result') stopPlayback(true);
      const current = editRef.current;
      if ((Object.keys(next) as Array<keyof AudioEditSettings>).some((key) => next[key] !== current[key])) remember();
      setEdit(next);
    },
    [remember, setEdit, stopPlayback],
  );

  const stepHistory = useCallback(
    (from: 'undo' | 'redo') => {
      const current = takeSnapshot();
      const stack = [...historyRef.current[from]];
      // Steps that changed nothing in the end (a drag that was cancelled) are passed over
      let target = stack.pop();
      while (target && snapshotKey(target) === snapshotKey(current)) target = stack.pop();
      if (target) {
        const other = from === 'undo' ? 'redo' : 'undo';
        const kept = [...historyRef.current[other], current];
        historyRef.current = from === 'undo' ? {undo: stack, redo: kept} : {undo: kept, redo: stack};
        const sameClip = target.activeId === current.activeId;
        if (!sameClip || playbackRef.current?.kind === 'result') stopPlayback(true);
        setClips(target.clips);
        setJoins(target.joins);
        setFades(target.fades);
        setActiveId(target.activeId);
        if (!sameClip) moveCursor(target.clips.find((c) => c.id === target.activeId)?.trim.start ?? 0);
      } else {
        historyRef.current = {...historyRef.current, [from]: []};
      }
      rememberedGestureRef.current = -1;
      showHistorySize();
    },
    [moveCursor, showHistorySize, stopPlayback, takeSnapshot],
  );

  /** Puts the start or end of the selection at the playhead, also while it is playing */
  const markHere = (edge: 'start' | 'end') => {
    const current = editRef.current;
    const at = getPlayheadTime() ?? cursorRef.current;
    if (edge === 'start') {
      const start = Math.max(0, Math.min(at, duration - MIN_SELECTION));
      // Past the old end: the selection now runs to the end of the file
      applyEdit({...current, start, end: current.end >= start + MIN_SELECTION ? current.end : duration});
    } else {
      const end = Math.min(duration, Math.max(at, MIN_SELECTION));
      applyEdit({...current, end, start: current.start <= end - MIN_SELECTION ? current.start : 0});
    }
  };

  // A file sent by another tool (a recording) joins whatever is already open
  const handledIncomingRef = useRef<File | null>(null);
  useEffect(() => {
    if (!incomingAudio || handledIncomingRef.current === incomingAudio) return;
    handledIncomingRef.current = incomingAudio;
    void addClips([incomingAudio]);
  }, [addClips, incomingAudio]);

  const createExport = async (): Promise<File[]> => {
    stopPlayback(true);
    const pair = await getRendered();
    if (!pair) return [];
    const blob = await encodeAudioBuffer(pair.after, exportSettings);
    const {extension} = getAudioFormatInfo(exportSettings.format);
    return [toFile(blob, exportSettings.filename, extension)];
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const [file] = await createExport();
      if (!file) return;
      downloadFile(file);
      onToast('success', `Exported ${exportSettings.format.toUpperCase()} (${formatBytes(file.size)})`);
    } catch (err) {
      onToast('error', err instanceof Error ? `Export failed: ${err.message}` : 'Export failed.');
    } finally {
      setIsExporting(false);
    }
  };

  // Space plays or pauses, the arrow keys move the playhead, unless a field or slider has the focus
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (e.defaultPrevented || !audio || !active) return;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      // In a text box Ctrl + Z belongs to the text; sliders and checkboxes have no undo of their own
      const inText = typing && !['range', 'checkbox'].includes((target as HTMLInputElement).type);
      const key = e.key.toLowerCase();
      if (!inText && (e.ctrlKey || e.metaKey) && (key === 'z' || key === 'y')) {
        e.preventDefault();
        stepHistory(key === 'y' || e.shiftKey ? 'redo' : 'undo');
        return;
      }
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
        e.preventDefault();
        skip((e.code === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 0.1));
        return;
      }
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'BUTTON')) {
        return;
      }
      if (e.code === 'Space' && audio && active) {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, audio, skip, stepHistory, togglePlay]);

  const estimatedBytes = useMemo(() => {
    if (!audio) return null;
    const channels =
      exportSettings.channels === 'mono' ? 1 : Math.max(...clips.map((c) => c.audio.buffer.numberOfChannels));
    return estimateAudioBytes(
      resultDuration,
      exportSettings.format,
      exportSettings.bitrate,
      exportSettings.format === 'ogg' ? 48000 : audio.buffer.sampleRate,
      channels,
      exportSettings.wavBitDepth,
    );
  }, [audio, clips, exportSettings, resultDuration]);

  const {label: formatLabel, extension: formatExtension} = getAudioFormatInfo(exportSettings.format);
  const shareButton = (
    <ShareButton
      iconOnly
      extension={formatExtension}
      getFiles={createExport}
      version={JSON.stringify([clips.map((c) => [c.id, c.trim]), joins, fades, cleanup, normalize, exportSettings])}
      onToast={onToast}
      disabled={!audio || isExporting || processing !== null}
    />
  );
  return (
    <>
      <div className={`grid grid-cols-1 gap-4 ${audio ? 'lg:grid-cols-[minmax(0,1fr)_356px] lg:items-start lg:gap-6' : ''}`}>
        <section
          aria-label="Audio editing workspace"
          className={audio ? 'overflow-hidden rounded-xl border border-slate-200 bg-white' : 'relative'}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragOver(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOver(false);
            const files = Array.from(e.dataTransfer.files ?? []);
            if (files.length === 0) return;
            void addClips(files);
          }}
        >
          <input
            ref={addInputRef}
            type="file"
            accept={ACCEPT}
            multiple
            className="sr-only"
            aria-label="Add audio clips"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = '';
              void addClips(files);
            }}
          />
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            className="sr-only"
            aria-label="Upload audio or video file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
              e.target.value = '';
            }}
          />

          {!audio ? (
            <div>
              <div
                className={`flex min-h-[340px] sm:min-h-[440px] lg:min-h-[520px] flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 sm:p-10 text-center transition-colors ${
                  isDragOver ? 'border-indigo-500 bg-indigo-50/70' : 'border-slate-300 bg-white hover:border-slate-400'
                }`}
              >
                <ToolBadge icon={AudioLines} />
                <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 text-balance">
                  Drop an audio or video file
                </h1>
                <p className="mt-2 max-w-md text-sm text-slate-600 leading-relaxed">
                  Cut out a part, join clips, or clean up a voice.
                </p>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => inputRef.current?.click()}
                  className={`mt-6 ${PRIMARY_BUTTON}`}
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{isLoading ? 'Reading audio...' : 'Choose Audio or Video'}</span>
                </button>
                <p className="mt-6 text-xs text-slate-500">
                  MP3, WAV, M4A, OGG or a video · up to 10 minutes · works offline
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* File bar */}
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-3 py-2 sm:px-4">
                <div className="flex min-w-0 items-center gap-2 text-xs text-slate-600">
                  <FileAudio className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
                  <span className="truncate font-medium text-slate-900">{audio.originalName}</span>
                  <span className="hidden sm:inline font-mono tabular-nums text-slate-500">
                    {formatAudioTime(audio.duration, false)} · {formatBytes(audio.fileSize)} ·{' '}
                    {audio.buffer.numberOfChannels > 1 ? 'Stereo' : 'Mono'}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    {isLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span className="hidden sm:inline">Replace</span>
                  </button>
                  <button
                    type="button"
                    onClick={clearAudio}
                    aria-label="Clear audio"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="bg-slate-100/70 px-3 pb-4 pt-3 sm:px-6 sm:pt-4">
                <Waveform
                  key={activeClip?.id}
                  buffer={audio.buffer}
                  start={edit.start}
                  end={edit.end}
                  mode={edit.mode}
                  isPlaying={playing !== null}
                  getPlayheadTime={getPlayheadTime}
                  cursorTime={cursor}
                  onSelectionLive={(start, end) => applyEdit({...editRef.current, start, end})}
                  onSelectionCommit={(start, end) => applyEdit({...editRef.current, start, end})}
                  onScrub={handleScrub}
                  toolbar={
                    <>
                      <button
                        type="button"
                        onClick={() => stepHistory('undo')}
                        disabled={historySize.undo === 0}
                        aria-label="Undo"
                        title="Undo (Ctrl + Z)"
                        className={ICON_BUTTON}
                      >
                        <Undo2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => stepHistory('redo')}
                        disabled={historySize.redo === 0}
                        aria-label="Redo"
                        title="Redo (Ctrl + Shift + Z)"
                        className={ICON_BUTTON}
                      >
                        <Redo2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </>
                  }
                />

                <p className="mt-3 text-center font-mono text-sm tabular-nums text-slate-500">
                  <PlayClock isPlaying={playing !== null} getPlayheadTime={getPlayheadTime} pausedAt={cursor} />
                  {' / '}
                  {formatAudioTime(duration)}
                </p>
                <div className="mt-2 flex items-center justify-center gap-4" onClick={dropMouseFocus}>
                  <button
                    type="button"
                    onClick={() => skip(-SKIP_SECONDS)}
                    aria-label={`Back ${SKIP_SECONDS} seconds`}
                    className={SKIP_BUTTON}
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>{SKIP_SECONDS}s</span>
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
                    disabled={processing !== null}
                    aria-label={playing ? 'Pause' : 'Play from the playhead'}
                    className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-indigo-600 text-white shadow-sm hover:bg-indigo-700 active:scale-95 disabled:opacity-70 transition-all"
                  >
                    {processing !== null ? (
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    ) : playing ? (
                      <Pause className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Play className="h-5 w-5 translate-x-px" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => skip(SKIP_SECONDS)}
                    aria-label={`Forward ${SKIP_SECONDS} seconds`}
                    className={SKIP_BUTTON}
                  >
                    <span>{SKIP_SECONDS}s</span>
                    <RotateCw className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <TrimControls
                  edit={edit}
                  duration={duration}
                  resultPlaying={playing === 'result'}
                  busy={processing !== null}
                  onChange={applyEdit}
                  onMark={markHere}
                  onCheck={checkCut}
                  onPlayResult={togglePlayResult}
                  onButtonClick={dropMouseFocus}
                />
                {processing !== null && (
                  <div className="mx-auto mt-3 max-w-xs" role="status" aria-live="polite">
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-[width] duration-200"
                        style={{width: `${Math.round(processing * 100)}%`}}
                      />
                    </div>
                    <p className="mt-1.5 text-center text-[11px] text-slate-500">
                      Cleaning audio… {Math.round(processing * 100)}%
                    </p>
                  </div>
                )}

                {processingActive && processing === null && (
                  <div className="mt-3 flex justify-center">
                    <div
                      role="radiogroup"
                      aria-label="Compare original and cleaned"
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1"
                    >
                      {([true, false] as const).map((before) => (
                        <button
                          key={String(before)}
                          type="button"
                          role="radio"
                          aria-checked={listenBefore === before}
                          onClick={() => {
                            if (listenBefore !== before) toggleBeforeAfter();
                          }}
                          className={`min-h-[32px] rounded-md px-3 text-xs font-medium transition-all ${
                            listenBefore === before
                              ? 'bg-white text-indigo-700 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {before ? 'Before' : isCleanupActive(cleanup) ? 'After clean-up' : 'After'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <p className="mt-3 text-center text-[11px] text-slate-500">
                  Tap or drag on the waveform to move the playhead. Drag the coloured handles to trim. Space plays, ← → move 0.1 s.
                </p>
              </div>

              <ClipList
                clips={clips}
                joins={joins}
                activeId={activeClip?.id ?? null}
                isLoading={isLoading}
                onSelect={selectClip}
                onMove={moveClip}
                onRemove={(id) => (clips.length === 1 ? clearAudio() : removeClip(id))}
                onJoinChange={updateJoin}
                onAdd={() => addInputRef.current?.click()}
              />
            </>
          )}
        </section>

        {audio && (
          <AudioSettingsPanel
            audio={audio}
            edit={edit}
            exportSettings={exportSettings}
            supported={supported}
            resultDuration={resultDuration}
            estimatedBytes={estimatedBytes}
            isPlaying={playing === 'result'}
            isExporting={isExporting}
            processing={processing}
            cleanup={cleanup}
            normalize={normalize}
            onCleanupChange={updateCleanup}
            onNormalizeChange={updateNormalize}
            onEditChange={applyEdit}
            onExportSettingsChange={(next) => {
              if (next.channels !== exportSettings.channels && playbackRef.current) stopPlayback(true);
              setExportSettings(next);
            }}
            onTogglePlay={togglePlayResult}
            onExport={() => void handleExport()}
            shareButton={shareButton}
          />
        )}
      </div>

      {/* Mobile sticky action bar */}
      {audio && (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 px-3 py-2.5 backdrop-blur-md lg:hidden">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-2.5">
            <div className="min-w-0 font-mono text-xs tabular-nums">
              <div className="font-semibold text-slate-900 truncate">{formatAudioTime(resultDuration)}</div>
              <div className="text-[11px] text-slate-500">
                {formatLabel} · ~{formatBytes(estimatedBytes)}
                {isCleanupActive(cleanup) && <span className="font-sans text-indigo-600"> · Clean ON</span>}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={togglePlayResult}
                disabled={processing !== null}
                aria-label={playing === 'result' ? 'Pause' : 'Play result'}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
                {processing !== null ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : playing === 'result' ? (
                  <Pause className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                disabled={isExporting || processing !== null}
                onClick={() => void handleExport()}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-45 whitespace-nowrap"
              >
                {isExporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Export</span>
              </button>
              {shareButton}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const SKIP_BUTTON =
  'inline-flex h-11 min-w-[56px] items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50';

/** After a mouse or touch click, lets go of the button so Space plays instead of pressing it again */
function dropMouseFocus(e: React.MouseEvent) {
  if (e.detail > 0 && document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

/** Ticking clock that updates itself while playing, so the whole studio does not re-render each frame. */
const PlayClock: React.FC<{
  isPlaying: boolean;
  getPlayheadTime: () => number | null;
  pausedAt: number;
}> = ({isPlaying, getPlayheadTime, pausedAt}) => {
  const spanRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const el = spanRef.current;
    if (!el) return;
    if (!isPlaying) {
      el.textContent = formatAudioTime(pausedAt);
      return;
    }
    let raf = 0;
    let last = '';
    const tick = () => {
      const position = getPlayheadTime();
      if (position !== null) {
        const text = formatAudioTime(position);
        if (text !== last) {
          el.textContent = text;
          last = text;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [getPlayheadTime, isPlaying, pausedAt]);

  return <span ref={spanRef} className="font-semibold text-slate-900">{formatAudioTime(pausedAt)}</span>;
};
