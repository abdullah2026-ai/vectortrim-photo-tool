import {Maximize2, ZoomIn, ZoomOut} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useTheme} from '../hooks/useTheme';
import {ICON_BUTTON} from '../components/ToolUi';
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
  /** Buttons at the left of the zoom buttons */
  toolbar?: React.ReactNode;
}

/** The part of the file on screen, in seconds */
interface View {
  start: number;
  span: number;
}

type DragKind = 'start' | 'end' | 'playhead';

const MIN_SELECTION = 0.05;
const TICK_STEPS = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
const CLICK_SLOP_PX = 4;
/** Closest zoom: this many seconds fill the width */
const MIN_SPAN = 0.5;
/** Dragging this close to a side moves a zoomed waveform along */
const EDGE_PX = 22;
const BAR_GAP = 3;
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
  toolbar,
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

  const [view, setViewState] = useState<View>({start: 0, span: duration});
  const viewRef = useRef(view);
  const zoomed = view.span < duration - 0.001;
  /** While playing, the view turns the page with the playhead until the user looks elsewhere */
  const followRef = useRef(true);

  const setView = useCallback(
    (start: number, span: number) => {
      const nextSpan = Math.max(Math.min(MIN_SPAN, duration), Math.min(duration, span));
      const next = {start: Math.max(0, Math.min(duration - nextSpan, start)), span: nextSpan};
      viewRef.current = next;
      setViewState(next);
    },
    [duration],
  );
  const isInView = (t: number) => t >= viewRef.current.start && t <= viewRef.current.start + viewRef.current.span;
  const playheadNow = () => getPlayheadTime() ?? cursorTime ?? 0;

  /** Zooms while the given time keeps its place on screen */
  const zoomAround = useCallback(
    (span: number, anchor: number) => {
      const {start: from, span: old} = viewRef.current;
      const next = Math.max(Math.min(MIN_SPAN, duration), Math.min(duration, span));
      setView(anchor - ((anchor - from) / old) * next, next);
    },
    [duration, setView],
  );
  const zoomBy = (factor: number) => {
    const {start: from, span} = viewRef.current;
    const playhead = playheadNow();
    followRef.current = true;
    if (isInView(playhead)) zoomAround(span / factor, playhead);
    else zoomAround(span / factor, from + span / 2);
  };

  const pointersRef = useRef(new Map<number, number>());
  const pinchRef = useRef<{distance: number; span: number; time: number} | null>(null);
  const dragRef = useRef<{
    kind: DragKind;
    pointerId: number;
    originX: number;
    /** Distance between the finger and the thing it holds, so grabbing never makes it jump */
    grab: number;
    lastX: number;
    playheadAtDown: number;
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

  // One bar every 3px keeps the waveform readable on phones and desktops alike.
  // Bars stand on a fixed grid in time, so they do not flicker while the view moves.
  const secondsPerBar = (view.span / Math.max(1, width)) * BAR_GAP;
  const barCount = Math.ceil(width / BAR_GAP) + 1;
  const firstBar = Math.floor(view.start / secondsPerBar + 1e-6);
  const peaks = useMemo(
    () =>
      width > 0
        ? computePeaks(buffer, barCount, firstBar * secondsPerBar * buffer.sampleRate, secondsPerBar * buffer.sampleRate)
        : new Float32Array(0),
    [buffer, barCount, firstBar, secondsPerBar, width],
  );
  // The height is measured over the whole file, so quiet parts stay quiet when zoomed in
  const loudest = useMemo(() => computePeaks(buffer, 1000).reduce((max, v) => Math.max(max, Math.abs(v)), 0.0001), [buffer]);

  const timeToX = useCallback((t: number) => ((t - view.start) / view.span) * width, [view, width]);
  /** Reads the newest view, also between two renders of a drag */
  const xToTime = (x: number) =>
    Math.max(0, Math.min(duration, viewRef.current.start + (x / Math.max(1, width)) * viewRef.current.span));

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

    const tallest = height / 2 - 6;
    const scale = tallest / loudest;
    const mid = height / 2;
    const selX0 = timeToX(start);
    const selX1 = timeToX(end);

    for (let b = 0; b < barCount; b++) {
      const x = timeToX((firstBar + b) * secondsPerBar);
      const center = x + 1;
      const inSelection = center >= selX0 && center <= selX1;
      const kept = mode === 'extract' ? inSelection : !inSelection;
      ctx.fillStyle = kept ? colors.kept : colors.dropped;
      const top = mid - Math.min(tallest, Math.max(0.5, -peaks[b * 2] * scale));
      const bottom = mid + Math.min(tallest, Math.max(0.5, peaks[b * 2 + 1] * scale));
      ctx.fillRect(x, top, 2, Math.max(1, bottom - top));
    }
  }, [peaks, barCount, firstBar, secondsPerBar, loudest, width, start, end, mode, timeToX, colors]);

  // Ctrl + wheel (or a trackpad pinch) zooms, a sideways wheel moves. Not passive: the page must not zoom too.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const {start: from, span} = viewRef.current;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const share = (e.clientX - el.getBoundingClientRect().left) / Math.max(1, el.clientWidth);
        zoomAround(span * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.006), from + share * span);
      } else {
        const sideways = e.shiftKey ? e.deltaY || e.deltaX : e.deltaX;
        if (!sideways || span >= duration) return;
        e.preventDefault();
        setView(from + (sideways / Math.max(1, el.clientWidth)) * span, span);
      }
      followRef.current = false;
    };
    el.addEventListener('wheel', onWheel, {passive: false});
    return () => el.removeEventListener('wheel', onWheel);
  }, [duration, setView, zoomAround]);

  useEffect(() => {
    if (isPlaying) followRef.current = true;
  }, [isPlaying]);

  // A paused playhead that moves out of sight (arrow keys, skip buttons) brings the view along
  useEffect(() => {
    const {start: from, span} = viewRef.current;
    if (cursorTime === null || dragRef.current || (cursorTime >= from && cursorTime <= from + span)) return;
    setView(cursorTime - span / 2, span);
  }, [cursorTime, setView]);

  // Playhead follows playback every frame without re-rendering React
  useEffect(() => {
    const el = playheadRef.current;
    if (!el) return;
    const place = (t: number | null) => {
      const x = t === null ? -1 : timeToX(t);
      if (width === 0 || x < -0.5 || x > width + 0.5) {
        el.style.opacity = '0';
        el.style.visibility = 'hidden';
        return;
      }
      el.style.opacity = '1';
      el.style.visibility = 'visible';
      el.style.transform = `translateX(${x}px)`;
    };
    if (!isPlaying) {
      place(cursorTime);
      return;
    }
    let raf = 0;
    const tick = () => {
      const t = getPlayheadTime();
      place(t);
      const {start: from, span} = viewRef.current;
      if (t !== null && !dragRef.current) {
        if (t >= from && t <= from + span) followRef.current = true;
        else if (followRef.current) setView(t - span * 0.08, span);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, getPlayheadTime, cursorTime, setView, timeToX, width]);

  const ticks = useMemo(() => {
    if (width === 0) return [];
    const step =
      TICK_STEPS.find((s) => (s / view.span) * width >= 64) ?? TICK_STEPS[TICK_STEPS.length - 1];
    const list: number[] = [];
    const viewEnd = view.start + view.span;
    for (let i = Math.max(1, Math.ceil(view.start / step)); i * step < Math.min(viewEnd, duration - step * 0.3); i++) {
      // A label cut off by the side is left out
      if (timeToX(i * step) >= 20 && timeToX(i * step) <= width - 20) list.push(i * step);
    }
    return list.map((t) => ({t, x: timeToX(t), label: formatAudioTime(t, step < 1)}));
  }, [duration, view, width, timeToX]);

  const localX = (e: React.PointerEvent) => {
    const rect = wrapRef.current!.getBoundingClientRect();
    return e.clientX - rect.left;
  };

  const beginDrag = (kind: DragKind, holdsGrip = false) => (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    e.stopPropagation();
    if (pinchRef.current || dragRef.current) return;
    wrapRef.current?.setPointerCapture(e.pointerId);
    const x = localX(e);
    const playhead = playheadNow();
    const held = kind === 'start' ? start : kind === 'end' ? end : playhead;
    dragRef.current = {
      kind,
      pointerId: e.pointerId,
      originX: x,
      grab: kind !== 'playhead' || holdsGrip ? x - timeToX(held) : 0,
      lastX: x,
      playheadAtDown: playhead,
      startAtDown: start,
      endAtDown: end,
      moved: false,
      latest: {start, end},
    };
    if (kind === 'playhead') onScrub(holdsGrip ? playhead : xToTime(x), 'start');
    if (zoomed) requestAnimationFrame(moveAlong);
  };

  const applyDrag = (x: number) => {
    const drag = dragRef.current;
    if (!drag) return;
    drag.lastX = x;
    if (!drag.moved && Math.abs(x - drag.originX) < CLICK_SLOP_PX) return;
    drag.moved = true;
    const t = xToTime(x - drag.grab);
    if (drag.kind === 'playhead') {
      onScrub(t, 'move');
      return;
    }
    const s = drag.kind === 'start' ? Math.max(0, Math.min(t, drag.endAtDown - MIN_SELECTION)) : drag.startAtDown;
    const en = drag.kind === 'end' ? Math.min(duration, Math.max(t, drag.startAtDown + MIN_SELECTION)) : drag.endAtDown;
    drag.latest = {start: s, end: en};
    onSelectionLive(s, en);
  };
  const applyDragRef = useRef(applyDrag);
  applyDragRef.current = applyDrag;

  /** Runs every frame of a drag on a zoomed waveform: near a side, the view moves on */
  const moveAlong = () => {
    const drag = dragRef.current;
    if (!drag) return;
    const past = drag.lastX < EDGE_PX ? drag.lastX - EDGE_PX : drag.lastX > width - EDGE_PX ? drag.lastX - width + EDGE_PX : 0;
    if (drag.moved && past !== 0) {
      const {start: from, span} = viewRef.current;
      setView(from + Math.max(-1, Math.min(1, past / 40)) * span * 0.02, span);
      applyDragRef.current(drag.lastX);
    }
    requestAnimationFrame(moveAlong);
  };

  /** A second finger turns the touch into a pinch: what the first one moved goes back */
  const trackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch') return;
    pointersRef.current.set(e.pointerId, localX(e));
    if (pointersRef.current.size !== 2) return;
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag?.kind === 'playhead') onScrub(drag.playheadAtDown, 'end');
    else if (drag?.moved) onSelectionCommit(drag.startAtDown, drag.endAtDown);
    const [a, b] = [...pointersRef.current.values()];
    pinchRef.current = {distance: Math.max(20, Math.abs(a - b)), span: viewRef.current.span, time: xToTime((a + b) / 2)};
    wrapRef.current?.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointersRef.current.has(e.pointerId)) pointersRef.current.set(e.pointerId, localX(e));
    const pinch = pinchRef.current;
    if (pinch) {
      if (pointersRef.current.size !== 2) return;
      const [a, b] = [...pointersRef.current.values()];
      const span = Math.max(Math.min(MIN_SPAN, duration), Math.min(duration, (pinch.span * pinch.distance) / Math.max(20, Math.abs(a - b))));
      setView(pinch.time - ((a + b) / 2 / Math.max(1, width)) * span, span);
      followRef.current = false;
      return;
    }
    if (dragRef.current?.pointerId === e.pointerId) applyDrag(localX(e));
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size === 0) pinchRef.current = null;
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (wrapRef.current?.hasPointerCapture(e.pointerId)) {
      wrapRef.current.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    if (drag.kind === 'playhead') onScrub(drag.moved || drag.grab === 0 ? xToTime(localX(e) - drag.grab) : drag.playheadAtDown, 'end');
    else if (drag.moved) onSelectionCommit(drag.latest.start, drag.latest.end);
  };

  // Only the visible part of the selection is drawn; a handle shows when its edge is on screen
  const viewEnd = view.start + view.span;
  const selLeft = Math.max(0, timeToX(start));
  const selWidth = Math.max(2, Math.min(width, timeToX(end)) - selLeft);
  const selVisible = end >= view.start && start <= viewEnd;
  const edges = (['start', 'end'] as const).filter((edge) => {
    const t = edge === 'start' ? start : end;
    return t >= view.start - 0.0001 && t <= viewEnd + 0.0001;
  });
  const zoomLevel = duration / view.span;

  /** The bar under a zoomed waveform: puts the middle of the view where the finger is */
  const panTo = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    followRef.current = false;
    setView(((e.clientX - rect.left) / Math.max(1, rect.width)) * duration - view.span / 2, view.span);
  };

  return (
    <div className="select-none">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex gap-1.5">{toolbar}</div>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => zoomBy(0.5)} disabled={!zoomed} aria-label="Zoom out" title="Zoom out" className={ICON_BUTTON}>
            <ZoomOut className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="w-9 text-center font-mono text-xs tabular-nums text-slate-600" role="status" aria-label="Zoom">
            {zoomLevel < 10 ? Math.round(zoomLevel * 10) / 10 : Math.round(zoomLevel)}x
          </span>
          <button
            type="button"
            onClick={() => zoomBy(2)}
            disabled={view.span <= MIN_SPAN + 0.001}
            aria-label="Zoom in"
            title="Zoom in"
            className={ICON_BUTTON}
          >
            <ZoomIn className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setView(0, duration)}
            disabled={!zoomed}
            aria-label="Show the whole file"
            title="Show the whole file"
            className={ICON_BUTTON}
          >
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div
        ref={wrapRef}
        className="relative touch-none cursor-pointer"
        style={{height: height + GRIP_HEIGHT}}
        onPointerDownCapture={trackPointerDown}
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
        {selVisible && <div
          role="group"
          aria-label={`Selection ${formatAudioTime(start)} to ${formatAudioTime(end)}`}
          className={`absolute bottom-0 border-y-2 ${
            mode === 'extract' ? 'border-amber-400 bg-amber-300/10' : 'border-rose-400 bg-rose-400/10'
          }`}
          style={{left: selLeft, width: selWidth, top: GRIP_HEIGHT}}
        >
          {edges.map((edge) => (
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
        </div>}

        {/* Playhead: the line lets touches through, the grip on top can be dragged */}
        <div
          ref={playheadRef}
          className="pointer-events-none absolute top-0 bottom-0 left-0 z-20 w-0.5 -ml-px bg-slate-900 opacity-0"
          aria-hidden="true"
        >
          <span
            onPointerDown={beginDrag('playhead', true)}
            className="pointer-events-auto absolute top-0 left-1/2 flex h-8 w-11 -translate-x-1/2 cursor-ew-resize items-start justify-center"
          >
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

      {/* Where the view is in the whole file; drag it to look elsewhere */}
      {zoomed && (
        <div
          className="relative mt-1 h-11 cursor-grab touch-none active:cursor-grabbing"
          title="Drag to move along the file"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            panTo(e);
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) panTo(e);
          }}
        >
          <div className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 overflow-hidden rounded-full bg-slate-200">
            <div
              className={`absolute inset-y-0 opacity-40 ${mode === 'extract' ? 'bg-amber-400' : 'bg-rose-400'}`}
              style={{left: `${(start / duration) * 100}%`, width: `${((end - start) / duration) * 100}%`}}
            />
          </div>
          <div
            className="absolute top-1/2 h-4 min-w-6 -translate-y-1/2 rounded-full bg-indigo-600 shadow-sm"
            style={{left: `min(${(view.start / duration) * 100}%, calc(100% - 24px))`, width: `${(view.span / duration) * 100}%`}}
          />
        </div>
      )}
    </div>
  );
};
