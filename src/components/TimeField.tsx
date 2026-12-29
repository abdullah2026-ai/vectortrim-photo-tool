import {Minus, Pencil, Plus} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {formatAudioTime, parseAudioTime} from '../audio/audioEngine';

const TIME_STEP = 0.1;

/** Time box that can be typed in. Anything negative, unreadable or out of range is corrected and explained. */
export const TimeField: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  onCommit: (seconds: number) => void;
}> = ({label, value, min, max, onCommit}) => {
  const [text, setText] = useState(formatAudioTime(value));
  const [focused, setFocused] = useState(false);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    if (!focused) setText(formatAudioTime(value));
  }, [value, focused]);

  const commit = (raw: string) => {
    // Only looked at, not changed: keep the exact time behind the rounded text
    if (raw === formatAudioTime(value)) {
      setProblem('');
      return;
    }
    const parsed = parseAudioTime(raw);
    if (parsed === null) {
      setText(formatAudioTime(value));
      setProblem('Type a time like 12.5 or 1:05');
      return;
    }
    const allowed = Math.max(min, Math.min(max, parsed));
    // Shown times are rounded to 0.01 s, so a smaller difference is not a mistake
    setProblem(Math.abs(allowed - parsed) > 0.01 ? `Allowed: ${formatAudioTime(min)} to ${formatAudioTime(max)}` : '');
    onCommit(allowed);
  };

  const step = (delta: number) => {
    setProblem('');
    onCommit(Math.max(min, Math.min(max, value + delta)));
  };

  return (
    <div className="min-w-0">
      <span className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-500">
        {label}
        <Pencil className="h-3 w-3" aria-hidden="true" />
      </span>
      <div className="flex min-h-[44px] items-stretch rounded-md border border-slate-300 bg-white focus-within:border-indigo-500">
        <button
          type="button"
          onClick={() => step(-TIME_STEP)}
          aria-label={`${label} minus 0.1 seconds`}
          className="flex w-9 shrink-0 items-center justify-center text-slate-500 hover:bg-slate-50 hover:text-slate-900"
        >
          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <input
          type="text"
          inputMode="decimal"
          value={text}
          aria-label={label}
          title="Click to type a time"
          onFocus={(e) => {
            setFocused(true);
            setProblem('');
            e.target.select();
          }}
          onChange={(e) => setText(e.target.value)}
          onBlur={(e) => {
            setFocused(false);
            commit(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          }}
          aria-invalid={problem !== ''}
          className="w-full min-w-0 cursor-text bg-transparent py-2 text-center font-mono text-base sm:text-sm tabular-nums text-slate-900 focus:outline-none"
        />
        <button
          type="button"
          onClick={() => step(TIME_STEP)}
          aria-label={`${label} plus 0.1 seconds`}
          className="flex w-9 shrink-0 items-center justify-center text-slate-500 hover:bg-slate-50 hover:text-slate-900"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
      {problem && (
        <p role="alert" className="mt-1 text-[11px] text-red-600">
          {problem}
        </p>
      )}
    </div>
  );
};
