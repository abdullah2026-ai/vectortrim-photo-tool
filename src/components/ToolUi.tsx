import {type LucideIcon, Wifi, WifiOff} from 'lucide-react';
import React from 'react';
import {useOnlineStatus} from '../hooks/usePWAInstall';

export const TEXT_INPUT =
  'h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-base sm:text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600';

export const ICON_BUTTON =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40';

/** Icon of the open tool in its own colour, as on the All Tools page. App sets --tool-color. */
export const ToolBadge: React.FC<{icon: LucideIcon}> = ({icon: Icon}) => (
  <div
    className="mb-4 flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-[#ffffff] shadow-sm"
    style={{backgroundColor: 'var(--tool-color, #4f46e5)'}}
  >
    <Icon className="h-8 w-8" strokeWidth={1.75} aria-hidden="true" />
  </div>
);

/** Card with heading used by tools that do not start from a file. */
export const ToolCard: React.FC<{icon: LucideIcon; title: string; description: string; children: React.ReactNode}> = ({
  icon: Icon,
  title,
  description,
  children,
}) => (
  <section
    aria-label={title}
    className="mx-auto flex min-h-[340px] w-full max-w-3xl flex-col items-center rounded-xl border border-slate-200 bg-white p-5 sm:p-10 text-center"
  >
    <ToolBadge icon={Icon} />
    <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
    <p className="mt-2 max-w-md text-sm text-slate-600 leading-relaxed">{description}</p>
    {children}
  </section>
);

/** Preview on the left, settings on the right (stacked on phones). */
export const ToolWorkspace: React.FC<{label: string; preview: React.ReactNode; children: React.ReactNode}> = ({
  label,
  preview,
  children,
}) => (
  <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_356px] lg:items-start lg:gap-6">
    <section aria-label={label} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 sm:p-5">
      {preview}
    </section>
    <aside className="space-y-5 rounded-xl border border-slate-200 bg-white p-4">{children}</aside>
  </div>
);

export const Field: React.FC<{label: string; value?: string; children: React.ReactNode}> = ({label, value, children}) => (
  <label className="block text-left text-xs font-medium text-slate-700">
    <span className="mb-1.5 flex items-center justify-between">
      {label}
      {value && <span className="font-mono tabular-nums text-slate-500">{value}</span>}
    </span>
    {children}
  </label>
);

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  display?: string;
  onChange: (value: number) => void;
}

export const Slider: React.FC<SliderProps> = ({label, value, min, max, step = 1, display, onChange}) => (
  <Field label={label} value={display}>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="vt-slider my-2 w-full"
    />
  </Field>
);

interface ChoiceProps<T extends string> {
  label: string;
  value: T;
  options: ReadonlyArray<{id: T; label: string}>;
  onChange: (value: T) => void;
}

export function Choice<T extends string>({label, value, options, onChange}: ChoiceProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="w-full text-left">
      <div className="mb-1.5 text-xs font-medium text-slate-700">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={value === option.id}
            onClick={() => onChange(option.id)}
            className={`min-h-[44px] sm:min-h-9 flex-1 rounded-md border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
              value === option.id
                ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Tells the user that this tool needs a connection, and whether there is one. */
export const InternetNote: React.FC = () => {
  const isOnline = useOnlineStatus();
  const Icon = isOnline ? Wifi : WifiOff;
  return (
    <p role="status" className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {isOnline ? 'Needs internet' : 'You are offline. Connect to the internet to use this tool.'}
    </p>
  );
};
