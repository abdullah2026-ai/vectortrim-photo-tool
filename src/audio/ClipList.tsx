import {ArrowDown, ArrowUp, Plus, X} from 'lucide-react';
import React from 'react';
import {formatAudioTime} from './audioEngine';
import type {AudioClip, ClipJoin, JoinType} from './joinEngine';
import {clipDuration} from './joinEngine';

interface ClipListProps {
  clips: AudioClip[];
  joins: ClipJoin[];
  activeId: string | null;
  isLoading: boolean;
  onSelect: (id: string) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onRemove: (id: string) => void;
  onJoinChange: (index: number, join: ClipJoin) => void;
  onAdd: () => void;
}

const JOIN_LABELS: Record<JoinType, string> = {
  pause: 'Pause',
  crossfade: 'Crossfade',
  direct: 'Direct',
};

const iconButton =
  'inline-flex h-11 w-11 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 disabled:pointer-events-none';

/** Clips joined in order. With one clip only the "Add clip" button shows. */
export const ClipList: React.FC<ClipListProps> = ({
  clips,
  joins,
  activeId,
  isLoading,
  onSelect,
  onMove,
  onRemove,
  onJoinChange,
  onAdd,
}) => {
  const multiple = clips.length > 1;

  return (
    <div className="border-t border-slate-200 px-3 py-3 sm:px-4">
      {multiple && (
        <ol aria-label="Clips to join" className="space-y-0">
          {clips.map((clip, i) => {
            const active = clip.id === activeId;
            const join = joins[i];
            return (
              <li key={clip.id}>
                <div
                  className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 transition-colors ${
                    active
                      ? 'border-indigo-500 bg-indigo-50'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelect(clip.id)}
                    aria-current={active}
                    className="flex min-h-11 sm:min-h-0 min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold ${
                        active ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-900">
                      {clip.audio.originalName}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-slate-500">
                      {formatAudioTime(clipDuration(clip), false)}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onMove(clip.id, -1)}
                    disabled={i === 0}
                    aria-label={`Move clip ${i + 1} up`}
                    className={iconButton}
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMove(clip.id, 1)}
                    disabled={i === clips.length - 1}
                    aria-label={`Move clip ${i + 1} down`}
                    className={iconButton}
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(clip.id)}
                    aria-label={`Remove clip ${i + 1}`}
                    className={`${iconButton} hover:bg-red-50 hover:text-red-600`}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {join && (
                  <div className="flex items-center gap-2 py-1.5 pl-4">
                    <span className="h-5 w-px bg-slate-300" aria-hidden="true" />
                    <select
                      value={join.type}
                      onChange={(e) => onJoinChange(i, {...join, type: e.target.value as JoinType})}
                      aria-label={`Join between clip ${i + 1} and ${i + 2}`}
                      className="h-11 sm:h-8 rounded-md border border-slate-200 bg-white px-2 text-base sm:text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
                    >
                      {(Object.keys(JOIN_LABELS) as JoinType[]).map((t) => (
                        <option key={t} value={t}>
                          {JOIN_LABELS[t]}
                        </option>
                      ))}
                    </select>
                    {join.type !== 'direct' && (
                      <label className="flex items-center gap-1 text-xs text-slate-600">
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0.1}
                          max={join.type === 'pause' ? 30 : 5}
                          step={0.1}
                          value={join.seconds}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            if (Number.isFinite(v)) {
                              const max = join.type === 'pause' ? 30 : 5;
                              onJoinChange(i, {...join, seconds: Math.max(0.1, Math.min(max, v))});
                            }
                          }}
                          aria-label={`${JOIN_LABELS[join.type]} length in seconds`}
                          className="h-11 w-20 sm:h-8 sm:w-16 rounded-md border border-slate-200 bg-white px-2 text-center font-mono text-base sm:text-xs tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none"
                        />
                        <span>sec</span>
                      </label>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <button
        type="button"
        onClick={onAdd}
        disabled={isLoading}
        className={`inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 text-xs font-medium text-slate-700 hover:border-indigo-500 hover:text-indigo-700 disabled:opacity-50 ${
          multiple ? 'mt-2' : ''
        }`}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        {multiple ? 'Add clip' : 'Add clip to join'}
      </button>
    </div>
  );
};
