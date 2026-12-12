import {AudioLines, Download, FileAudio, Loader2, Pause, Play, Trash2, Upload} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {formatBytes} from '../utils/formatters';
import {
  applyFades,
  decodeAudioFile,
  estimateAudioBytes,
  formatAudioTime,
  getAudioContext,
  getResultDuration,
  renderEdit,
  resultTimeToSource,
  sourceTimeToResult,
} from './audioEngine';
import {detectSupportedFormats, encodeAudioBuffer} from './audioEncoder';
import {AudioSettingsPanel} from './AudioSettingsPanel';
import type {AudioEditSettings, AudioExportSettings, AudioFormat, LoadedAudio} from './audioTypes';
import {getAudioFormatInfo} from './audioTypes';
import {Waveform} from './Waveform';
import {applyCleanup, applyNormalize} from './cleanup/cleanupChain';
import type {CleanupSettings, NormalizeSettings} from './cleanup/cleanupTypes';
import {DEFAULT_CLEANUP, DEFAULT_NORMALIZE, isCleanupActive} from './cleanup/cleanupTypes';

const ACCEPT =
  'audio/*,.mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.flac,.webm,.mp4,.amr,.3gp';

interface AudioStudioProps {
  /** False while another tab is shown: playback pauses and shortcuts are ignored */
  active: boolean;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const DEFAULT_EDIT: AudioEditSettings = {
  mode: 'extract',
  start: 0,
  end: 0,
  fadeIn: false,
  fadeInSeconds: 1,
  fadeOut: false,
  fadeOutSeconds: 1,
};

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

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

function saveStored(key: string, value: object) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage unavailable: settings just won't persist
  }
}

interface RenderedPair {
  key: string;
  audio: LoadedAudio;
  /** Trimmed audio with fades, no clean-up */
  before: AudioBuffer;
  /** What Export writes: trim → clean-up → normalize → fades */
  after: AudioBuffer;
}

function safeFilename(name: string): string {
  return name.trim().replace(/[\\/:*?"<>|]+/g, '-') || 'vectortrim-audio';
}

export default function AudioStudio({active, onToast}: AudioStudioProps) {
  const [audio, setAudio] = useState<LoadedAudio | null>(null);
  const [edit, setEdit] = useState<AudioEditSettings>(DEFAULT_EDIT);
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
  const [isPlaying, setIsPlaying] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  /** Paused position inside the edited result, in seconds */
  const [resultCursor, setResultCursor] = useState(0);
  const [cleanup, setCleanup] = useState<CleanupSettings>(() => loadStored(CLEANUP_KEY, DEFAULT_CLEANUP));
  const [normalize, setNormalize] = useState<NormalizeSettings>(() =>
    loadStored(NORMALIZE_KEY, DEFAULT_NORMALIZE),
  );
  /** Clean-up progress 0..1 while processing, null when idle */
  const [processing, setProcessing] = useState<number | null>(null);
  /** A/B: play the untouched trim instead of the cleaned one */
  const [listenBefore, setListenBefore] = useState(false);
  const renderedRef = useRef<RenderedPair | null>(null);
  const listenBeforeRef = useRef(listenBefore);
  listenBeforeRef.current = listenBefore;

  const inputRef = useRef<HTMLInputElement | null>(null);
  const playbackRef = useRef<{node: AudioBufferSourceNode; startedAt: number; offset: number} | null>(
    null,
  );
  const editRef = useRef(edit);
  editRef.current = edit;

  useEffect(() => {
    let cancelled = false;
    void detectSupportedFormats().then((result) => {
      if (!cancelled) setSupported(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const stopPlayback = useCallback((keepPosition = true) => {
    const pb = playbackRef.current;
    if (pb) {
      pb.node.onended = null;
      try {
        pb.node.stop();
      } catch {
        // already stopped
      }
      if (keepPosition) {
        const ctx = getAudioContext();
        setResultCursor(Math.max(0, ctx.currentTime - pb.startedAt + pb.offset));
      }
      playbackRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  useEffect(() => () => stopPlayback(false), [stopPlayback]);

  useEffect(() => saveStored(CLEANUP_KEY, cleanup), [cleanup]);
  useEffect(() => saveStored(NORMALIZE_KEY, normalize), [normalize]);

  useEffect(() => {
    if (!active && playbackRef.current) stopPlayback(true);
  }, [active, stopPlayback]);

  const duration = audio?.duration ?? 0;
  const resultDuration = audio ? getResultDuration(edit, duration) : 0;

  const processingActive = isCleanupActive(cleanup) || normalize.enabled;

  /** Builds (or reuses) the before/after pair for the current settings. */
  const getRendered = useCallback(async (): Promise<RenderedPair | null> => {
    if (!audio) return null;
    const current = editRef.current;
    const channels = exportSettings.channels;
    const cleanActive = isCleanupActive(cleanup);
    const key = JSON.stringify({
      cut: [current.mode, current.start, current.end],
      fades: [current.fadeIn, current.fadeInSeconds, current.fadeOut, current.fadeOutSeconds],
      channels,
      cleanup: cleanActive ? cleanup : null,
      normalize: normalize.enabled ? normalize.target : null,
    });
    const cached = renderedRef.current;
    if (cached && cached.key === key && cached.audio === audio) return cached;

    const before = renderEdit(audio.buffer, current, channels);
    let after = before;
    if (cleanActive || normalize.enabled) {
      setProcessing(0);
      try {
        const base = renderEdit(audio.buffer, current, channels, false);
        const cleaned = cleanActive ? await applyCleanup(base, cleanup, (p) => setProcessing(p)) : base;
        after = applyFades(await applyNormalize(cleaned, normalize), current);
      } finally {
        setProcessing(null);
      }
    }
    const pair = {key, audio, before, after};
    renderedRef.current = pair;
    return pair;
  }, [audio, cleanup, exportSettings.channels, normalize]);

  const startPlayback = useCallback(
    async (fromResultTime: number) => {
      if (!audio) return;
      stopPlayback(false);
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') await ctx.resume();
      let pair: RenderedPair | null;
      try {
        pair = await getRendered();
      } catch (err) {
        onToast('error', err instanceof Error ? `Clean-up failed: ${err.message}` : 'Clean-up failed.');
        return;
      }
      if (!pair) return;
      const rendered = listenBeforeRef.current ? pair.before : pair.after;
      const offset = fromResultTime >= rendered.duration - 0.02 ? 0 : Math.max(0, fromResultTime);
      const node = ctx.createBufferSource();
      node.buffer = rendered;
      node.connect(ctx.destination);
      node.onended = () => {
        playbackRef.current = null;
        setIsPlaying(false);
        setResultCursor(0);
      };
      node.start(0, offset);
      playbackRef.current = {node, startedAt: ctx.currentTime, offset};
      setIsPlaying(true);
    },
    [audio, getRendered, onToast, stopPlayback],
  );

  const togglePlay = useCallback(() => {
    if (processing !== null) return;
    if (isPlaying) stopPlayback(true);
    else void startPlayback(resultCursor);
  }, [isPlaying, processing, resultCursor, startPlayback, stopPlayback]);

  /** Switch between original and cleaned at the same moment, so the difference is easy to hear */
  const toggleBeforeAfter = useCallback(() => {
    const next = !listenBeforeRef.current;
    listenBeforeRef.current = next;
    setListenBefore(next);
    const pb = playbackRef.current;
    if (pb) {
      const position = getAudioContext().currentTime - pb.startedAt + pb.offset;
      void startPlayback(position);
    }
  }, [startPlayback]);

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

  const getPlayheadTime = useCallback(() => {
    const pb = playbackRef.current;
    if (!pb || !audio) return null;
    const t = getAudioContext().currentTime - pb.startedAt + pb.offset;
    return resultTimeToSource(t, editRef.current, audio.duration);
  }, [audio]);

  const handleFile = useCallback(
    async (file: File) => {
      stopPlayback(false);
      setIsLoading(true);
      try {
        const loaded = await decodeAudioFile(file);
        setAudio(loaded);
        setEdit({...DEFAULT_EDIT, end: loaded.duration});
        setResultCursor(0);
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
      } catch (err) {
        onToast('error', err instanceof Error ? err.message : 'Could not open that audio file.');
      } finally {
        setIsLoading(false);
      }
    },
    [onToast, stopPlayback, supported],
  );

  const clearAudio = () => {
    stopPlayback(false);
    setAudio(null);
    setEdit(DEFAULT_EDIT);
    setResultCursor(0);
  };

  // Any change to what will be kept restarts the preview from the beginning
  const applyEdit = useCallback(
    (next: AudioEditSettings) => {
      const cutChanged =
        next.mode !== editRef.current.mode ||
        next.start !== editRef.current.start ||
        next.end !== editRef.current.end;
      if (cutChanged) {
        stopPlayback(false);
        setResultCursor(0);
      } else if (playbackRef.current) {
        stopPlayback(true);
      }
      setEdit(next);
    },
    [stopPlayback],
  );

  const handleSeek = useCallback(
    (sourceTime: number) => {
      if (!audio) return;
      const resultTime = sourceTimeToResult(sourceTime, editRef.current, audio.duration);
      if (resultTime === null) return;
      if (playbackRef.current) void startPlayback(resultTime);
      else setResultCursor(resultTime);
    },
    [audio, startPlayback],
  );

  const handleExport = async () => {
    if (!audio) return;
    stopPlayback(true);
    setIsExporting(true);
    try {
      const pair = await getRendered();
      if (!pair) return;
      const blob = await encodeAudioBuffer(pair.after, exportSettings);
      const ext = getAudioFormatInfo(exportSettings.format).extension;
      downloadBlob(blob, `${safeFilename(exportSettings.filename)}.${ext}`);
      onToast('success', `Exported ${ext.toUpperCase()} (${formatBytes(blob.size)})`);
    } catch (err) {
      onToast('error', err instanceof Error ? `Export failed: ${err.message}` : 'Export failed.');
    } finally {
      setIsExporting(false);
    }
  };

  // Space toggles playback when not typing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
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
  }, [active, audio, togglePlay]);

  const estimatedBytes = useMemo(() => {
    if (!audio) return null;
    const channels = exportSettings.channels === 'mono' ? 1 : audio.buffer.numberOfChannels;
    return estimateAudioBytes(
      resultDuration,
      exportSettings.format,
      exportSettings.bitrate,
      exportSettings.format === 'ogg' ? 48000 : audio.buffer.sampleRate,
      channels,
      exportSettings.wavBitDepth,
    );
  }, [audio, exportSettings, resultDuration]);

  const formatLabel = getAudioFormatInfo(exportSettings.format).label;
  const cursorSourceTime = audio ? resultTimeToSource(resultCursor, edit, duration) : null;

  return (
    <>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_356px] lg:items-start lg:gap-6">
        <section
          aria-label="Audio editing workspace"
          className="overflow-hidden rounded-xl border border-slate-200 bg-white"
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
            const file = e.dataTransfer.files?.[0];
            if (file) void handleFile(file);
          }}
        >
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            className="sr-only"
            aria-label="Upload audio file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
              e.target.value = '';
            }}
          />

          {!audio ? (
            <div className="p-3 sm:p-5">
              <div
                className={`flex min-h-[340px] sm:min-h-[440px] lg:min-h-[520px] flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 sm:p-10 text-center transition-colors ${
                  isDragOver ? 'border-indigo-500 bg-indigo-50/70' : 'border-slate-300 bg-white hover:border-slate-400'
                }`}
              >
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <AudioLines className="h-7 w-7" aria-hidden="true" />
                </div>
                <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 text-balance">
                  Drop an audio file to trim
                </h1>
                <p className="mt-2 max-w-md text-sm text-slate-600 leading-relaxed">
                  Cut, extract, or delete a part, add fades, and export to MP3, WAV, M4A, or OGG. Processed
                  100% locally in your browser.
                </p>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => inputRef.current?.click()}
                  className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-60 transition-all whitespace-nowrap"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{isLoading ? 'Reading audio...' : 'Choose Audio'}</span>
                </button>
                <p className="mt-6 text-xs text-slate-500">
                  MP3, WAV, M4A, AAC, OGG, OPUS, FLAC · phone recordings work too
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

              <div className="bg-slate-100/70 px-3 pb-4 pt-6 sm:px-6 sm:pt-10">
                <Waveform
                  buffer={audio.buffer}
                  start={edit.start}
                  end={edit.end}
                  mode={edit.mode}
                  isPlaying={isPlaying}
                  getPlayheadTime={getPlayheadTime}
                  cursorTime={cursorSourceTime}
                  onSelectionLive={(start, end) => setEdit((prev) => ({...prev, start, end}))}
                  onSelectionCommit={(start, end) => applyEdit({...editRef.current, start, end})}
                  onSeek={handleSeek}
                />

                <div className="mt-4 flex items-center justify-between gap-3">
                  <span className="font-mono text-xs tabular-nums text-slate-500 w-24">
                    {formatAudioTime(edit.start, false)}–{formatAudioTime(edit.end, false)}
                  </span>
                  <button
                    type="button"
                    onClick={togglePlay}
                    disabled={processing !== null}
                    aria-label={isPlaying ? 'Pause' : 'Play result'}
                    className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-indigo-600 text-white shadow-sm hover:bg-indigo-700 active:scale-95 disabled:opacity-70 transition-all"
                  >
                    {processing !== null ? (
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    ) : isPlaying ? (
                      <Pause className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Play className="h-5 w-5 translate-x-px" aria-hidden="true" />
                    )}
                  </button>
                  <span className="w-24 text-right font-mono text-xs tabular-nums text-slate-500">
                    <PlayClock
                      isPlaying={isPlaying}
                      playbackRef={playbackRef}
                      pausedAt={resultCursor}
                    />{' '}
                    / <span className="font-semibold text-slate-900">{formatAudioTime(resultDuration, false)}</span>
                  </span>
                </div>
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
                          {before ? 'Before' : 'After clean-up'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <p className="mt-3 text-center text-[11px] text-slate-500">
                  Drag the handles or drag across the waveform to select. Tap to jump. Space plays.
                </p>
              </div>
            </>
          )}
        </section>

        <AudioSettingsPanel
          audio={audio}
          edit={edit}
          exportSettings={exportSettings}
          supported={supported}
          resultDuration={resultDuration}
          estimatedBytes={estimatedBytes}
          isPlaying={isPlaying}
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
          onTogglePlay={togglePlay}
          onExport={() => void handleExport()}
        />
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
                onClick={togglePlay}
                disabled={processing !== null}
                aria-label={isPlaying ? 'Pause' : 'Play result'}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
                {processing !== null ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : isPlaying ? (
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
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Ticking clock that updates itself while playing, so the whole studio does not re-render each frame. */
const PlayClock: React.FC<{
  isPlaying: boolean;
  playbackRef: React.RefObject<{node: AudioBufferSourceNode; startedAt: number; offset: number} | null>;
  pausedAt: number;
}> = ({isPlaying, playbackRef, pausedAt}) => {
  const spanRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const el = spanRef.current;
    if (!el) return;
    if (!isPlaying) {
      el.textContent = formatAudioTime(pausedAt, false);
      return;
    }
    let raf = 0;
    let last = '';
    const tick = () => {
      const pb = playbackRef.current;
      if (pb) {
        const text = formatAudioTime(getAudioContext().currentTime - pb.startedAt + pb.offset, false);
        if (text !== last) {
          el.textContent = text;
          last = text;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, pausedAt, playbackRef]);

  return <span ref={spanRef}>{formatAudioTime(pausedAt, false)}</span>;
};
