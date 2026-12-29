import {Ear, Loader2, Pause, Play} from 'lucide-react';
import React, {useRef} from 'react';
import {TimeField} from '../components/TimeField';
import {formatAudioTime} from './audioEngine';
import type {AudioEditSettings} from './audioTypes';

const MIN_SELECTION = 0.05;
const BUTTON =
  'inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45';

/** One bar with two thumbs: the start and the end of the selection */
const RangeBar: React.FC<{
  start: number;
  end: number;
  duration: number;
  deleting: boolean;
  onChange: (start: number, end: number) => void;
}> = ({start, end, duration, deleting, onChange}) => {
  const barRef = useRef<HTMLDivElement | null>(null);

  const setEdge = (edge: 'start' | 'end', time: number) => {
    if (edge === 'start') onChange(Math.max(0, Math.min(time, end - MIN_SELECTION)), end);
    else onChange(start, Math.min(duration, Math.max(time, start + MIN_SELECTION)));
  };

  const percent = (t: number) => `${(t / Math.max(duration, 0.001)) * 100}%`;
  const colour = deleting ? 'bg-rose-400' : 'bg-amber-400';

  return (
    <div className="px-4">
      <div ref={barRef} className="relative h-11">
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-slate-200" />
        <div
          className={`absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full ${colour}`}
          style={{left: percent(start), width: percent(end - start)}}
        />
        {(['start', 'end'] as const).map((edge) => {
          const value = edge === 'start' ? start : end;
          return (
            <div
              key={edge}
              role="slider"
              tabIndex={0}
              aria-label={edge === 'start' ? 'Selection start' : 'Selection end'}
              aria-valuemin={0}
              aria-valuemax={duration}
              aria-valuenow={value}
              aria-valuetext={formatAudioTime(value)}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                const rect = barRef.current?.getBoundingClientRect();
                if (!rect || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
                setEdge(edge, ((e.clientX - rect.left) / Math.max(1, rect.width)) * duration);
              }}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                e.preventDefault();
                setEdge(edge, value + (e.key === 'ArrowLeft' ? -0.1 : 0.1));
              }}
              // The touch areas lean outwards, so both thumbs can be caught when they are close together
              className={`absolute top-0 flex h-11 w-11 cursor-ew-resize touch-none items-center rounded-lg ${
                edge === 'start' ? '-ml-[34px] justify-end' : '-ml-2.5 justify-start'
              }`}
              style={{left: percent(value)}}
            >
              <span className={`h-5 w-5 rounded-full border-2 border-white shadow-sm ${colour}`} />
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** Everything that decides the cut, kept next to the play button */
export const TrimControls: React.FC<{
  edit: AudioEditSettings;
  duration: number;
  resultPlaying: boolean;
  busy: boolean;
  onChange: (next: AudioEditSettings) => void;
  onMark: (edge: 'start' | 'end') => void;
  onCheck: () => void;
  onPlayResult: () => void;
  onButtonClick: (e: React.MouseEvent) => void;
}> = ({edit, duration, resultPlaying, busy, onChange, onMark, onCheck, onPlayResult, onButtonClick}) => {
  const deleting = edit.mode === 'delete';
  return (
    <div className="mx-auto mt-4 max-w-xl space-y-2.5 rounded-xl border border-slate-200 bg-white p-3">
      <div role="radiogroup" aria-label="Trim mode" className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
        {(['extract', 'delete'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={edit.mode === mode}
            onClick={() => onChange({...edit, mode})}
            className={`min-h-[44px] rounded-md px-2 text-xs font-medium transition-all sm:min-h-[36px] ${
              edit.mode === mode ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {mode === 'extract' ? 'Extract Selected' : 'Delete Selected'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2" onClick={onButtonClick}>
        <button type="button" onClick={() => onMark('start')} className={BUTTON}>
          Start here
        </button>
        <button type="button" onClick={() => onMark('end')} className={BUTTON}>
          End here
        </button>
      </div>

      <RangeBar
        start={edit.start}
        end={edit.end}
        duration={duration}
        deleting={deleting}
        onChange={(start, end) => onChange({...edit, start, end})}
      />

      <div className="grid grid-cols-2 gap-2">
        <TimeField
          label="From"
          value={edit.start}
          min={0}
          max={Math.max(0, edit.end - MIN_SELECTION)}
          onCommit={(start) => onChange({...edit, start})}
        />
        <TimeField
          label="To"
          value={edit.end}
          min={Math.min(duration, edit.start + MIN_SELECTION)}
          max={duration}
          onCommit={(end) => onChange({...edit, end})}
        />
      </div>

      <div className="grid grid-cols-3 gap-2" onClick={onButtonClick}>
        <button type="button" disabled={busy} onClick={onCheck} className={BUTTON}>
          <Ear className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" />
          {deleting ? 'Check cut' : 'Check end'}
        </button>
        <button type="button" disabled={busy} onClick={onPlayResult} className={BUTTON}>
          {busy ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
          ) : resultPlaying ? (
            <Pause className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          {resultPlaying ? 'Pause' : 'Play result'}
        </button>
        <button type="button" onClick={() => onChange({...edit, start: 0, end: duration})} className={BUTTON}>
          Whole file
        </button>
      </div>
    </div>
  );
};
