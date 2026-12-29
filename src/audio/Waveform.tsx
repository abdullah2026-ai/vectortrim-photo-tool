import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useTheme} from '../hooks/useTheme';
import {computePeaks, formatAudioTime} from './audioEngine';
import type {TrimMode} from './audioTypes';

interface WaveformProps {
  buffer: AudioBuffer;
  start: number;
  end: number;
  mode: TrimMode;
  isPlaying: boolean;
  /** Current playback position on the original timeline, polled every frame while playing */
  getPlayheadTime: () => number | null;
  /** Position shown while paused */
  cursorTime: number | null;
  onSelectionLive: (start: number, end: number) => void;
  onSelectionCommit: (start: number, end: number) => void;
  /** The playhead is being dragged (or the waveform was tapped) */
  onScrub: (time: number, phase: 'start' | 'move' | 'end') => void;
}

type DragKind = 'start' | 'end' | 'playhead';

const MIN_SELECTION = 0.05;
const TICK_STEPS = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
const CLICK_SLOP_PX = 4;
/** Strip above the waveform where the playhead's grip lives, clear of the trim handles */
const GRIP_HEIGHT = 32;

export const Waveform: React.FC<WaveformProps> = ({
  buffer,
  start,
  end,
  mode,
  isPlaying,
  getPlayheadTime,
  cursorTime,
  onSelectionLive,
  onSelectionCommit,
  onScrub,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playheadRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  const height = 132;
  const theme = useTheme();
  const colors = useMemo(
    () =>
      theme === 'dark'
        ? {kept: '#7c83f5', dropped: '#4a4a52'}
        : {kept: '#4f46e5', dropped: '#cbd5e1'},
    [theme],
  );
  const duration = buffer.duration;

  const dragRef = useRef<{
    kind: DragKind;
    pointerId: number;
    originX: number;
    startAtDown: number;
    endAtDown: number;
    moved: boolean;
    latest: {start: number; end: number};
  } | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setWidth(Math.floor(el.getBoundingClientRect().width));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // One bar every 3px keeps the waveform readable on phones and desktops alike
  const barGap = 3;
  const bucketCount = Math.max(1, Math.floor(width / barGap));
  const peaks = useMemo(
    () => (width > 0 ? computePeaks(buffer, bucketCount) : new Float32Array(0)),
    [buffer, bucketCount, width],
  );

  const timeToX = useCallback((t: number) => (t / duration) * width, [duration, width]);
  const xToTime = useCallback(
    (x: number) => Math.max(0, Math.min(duration, (x / Math.max(1, width)) * duration)),
    [duration, width],
  );

  // Draw waveform bars, colouring the part that will be kept
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width === 0) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    let globalMax = 0.0001;
    for (let i = 0; i < peaks.length; i++) globalMax = Math.max(globalMax, Math.abs(peaks[i]));
    const scale = (height / 2 - 6) / globalMax;
    const mid = height / 2;
    const selX0 = timeToX(start);
    const selX1 = timeToX(end);

    for (let b = 0; b < bucketCount; b++) {
      const x = b * barGap;
      const center = x + 1;
      const inSelection = center >= selX0 && center <= selX1;
      const kept = mode === 'extract' ? inSelection : !inSelection;
      ctx.fillStyle = kept ? colors.kept : colors.dropped;
      const top = mid - Math.max(0.5, -peaks[b * 2] * scale);
      const bottom = mid + Math.max(0.5, peaks[b * 2 + 1] * scale);
      ctx.fillRect(x, top, 2, Math.max(1, bottom - top));
    }
  }, [peaks, bucketCount, width, start, end, mode, timeToX, colors]);

  // Playhead follows playback every frame without re-rendering React
  useEffect(() => {
    const el = playheadRef.current;
    if (!el) return;
    const place = (t: number | null) => {
      if (t === null || width === 0) {
        el.style.opacity = '0';
        return;
      }
      el.style.opacity = '1';
      el.style.transform = `translateX(${timeToX(t)}px)`;
    };
    if (!isPlaying) {
      place(cursorTime);
      return;
    }
    let raf = 0;
    const tick = () => {
      place(getPlayheadTime());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, getPlayheadTime, cursorTime, timeToX, width]);

  const ticks = useMemo(() => {
    if (width === 0) return [];
    const step =
      TICK_STEPS.find((s) => (s / duration) * width >= 64) ?? TICK_STEPS[TICK_STEPS.length - 1];
    const list: number[] = [];
    for (let t = step; t < duration - step * 0.3; t += step) list.push(t);
    return list.map((t) => ({t, x: timeToX(t), label: formatAudioTime(t, step < 1)}));
  }, [duration, width, timeToX]);

  const localX = (e: React.PointerEvent) => {
    const rect = wrapRef.current!.getBoundingClientRect();
    return e.clientX - rect.left;
  };

  const beginDrag = (kind: DragKind) => (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    e.stopPropagation();
    wrapRef.current?.setPointerCapture(e.pointerId);
    const x = localX(e);
    dragRef.current = {
      kind,
      pointerId: e.pointerId,
      originX: x,
      startAtDown: start,
      endAtDown: end,
      moved: false,
      latest: {start, end},
    };
    if (kind === 'playhead') onScrub(xToTime(x), 'start');
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const x = localX(e);
    if (drag.kind === 'playhead') {
      onScrub(xToTime(x), 'move');
      return;
    }
    if (!drag.moved && Math.abs(x - drag.originX) < CLICK_SLOP_PX) return;
    drag.moved = true;
    const t = xToTime(x);
    let s = drag.startAtDown;
    let en = drag.endAtDown;

    if (drag.kind === 'start') {
      s = Math.min(t, en - MIN_SELECTION);
    } else {
      en = Math.max(t, s + MIN_SELECTION);
    }
    s = Math.max(0, s);
    en = Math.min(duration, en);
    drag.latest = {start: s, end: en};
    onSelectionLive(s, en);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (wrapRef.current?.hasPointerCapture(e.pointerId)) {
      wrapRef.current.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    if (drag.kind === 'playhead') onScrub(xToTime(localX(e)), 'end');
    else if (drag.moved) onSelectionCommit(drag.latest.start, drag.latest.end);
  };

  const selLeft = timeToX(start);
  const selWidth = Math.max(2, timeToX(end) - selLeft);

  return (
    <div className="select-none">
      <div
        ref={wrapRef}
        className="relative touch-none cursor-pointer"
        style={{height: height + GRIP_HEIGHT}}
        onPointerDown={beginDrag('playhead')}
        onPointerMove={onPointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
      >
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-x-0 bottom-0 rounded-lg bg-slate-50 ring-1 ring-slate-200"
          style={{width: '100%', height}}
          aria-hidden="true"
        />

        {/* Selection frame */}
        <div
          role="group"
          aria-label={`Selection ${formatAudioTime(start)} to ${formatAudioTime(end)}`}
          className={`absolute bottom-0 border-y-2 ${
            mode === 'extract' ? 'border-amber-400 bg-amber-300/10' : 'border-rose-400 bg-rose-400/10'
          }`}
          style={{left: selLeft, width: selWidth, top: GRIP_HEIGHT}}
        >
          {(['start', 'end'] as const).map((edge) => (
            <button
              key={edge}
              type="button"
              aria-label={edge === 'start' ? 'Drag selection start' : 'Drag selection end'}
              onPointerDown={beginDrag(edge)}
              className={`absolute top-0 bottom-0 z-10 w-11 cursor-ew-resize touch-none focus-visible:outline-none ${
                edge === 'start' ? '-left-[22px]' : '-right-[22px]'
              }`}
            >
              <span
                className={`absolute top-0 bottom-0 left-1/2 w-2.5 -translate-x-1/2 rounded-sm ${
                  mode === 'extract' ? 'bg-amber-400' : 'bg-rose-400'
                } flex items-center justify-center`}
              >
                <span className="h-5 w-0.5 rounded-full bg-white/80" />
              </span>
            </button>
          ))}
        </div>

        {/* Playhead: the line lets touches through, the grip on top can be dragged */}
        <div
          ref={playheadRef}
          className="pointer-events-none absolute top-0 bottom-0 left-0 z-20 w-0.5 -ml-px bg-slate-900 opacity-0"
          aria-hidden="true"
        >
          <span className="pointer-events-auto absolute top-0 left-1/2 flex h-8 w-11 -translate-x-1/2 cursor-ew-resize items-start justify-center">
            <span className="flex h-7 w-6 items-center justify-center gap-0.5 rounded-md bg-slate-900 shadow-sm">
              <span className="h-3 w-0.5 rounded-full bg-white/80" />
              <span className="h-3 w-0.5 rounded-full bg-white/80" />
            </span>
          </span>
        </div>
      </div>

      {/* Time ruler */}
      <div className="relative mt-1.5 h-4 font-mono text-[10px] tabular-nums text-slate-400" aria-hidden="true">
        {ticks.map((tick) => (
          <span key={tick.t} className="absolute -translate-x-1/2" style={{left: tick.x}}>
            {tick.label}
          </span>
        ))}
      </div>
    </div>
  );
};
