import {Download, Loader2, Minus, Pause, Play, Plus} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {CollapsibleSection} from '../components/CollapsibleSection';
import {formatBytes} from '../utils/formatters';
import {formatAudioTime, parseAudioTime} from './audioEngine';
import type {AudioEditSettings, AudioExportSettings, AudioFormat, LoadedAudio} from './audioTypes';
import {AUDIO_FORMATS, getAudioFormatInfo} from './audioTypes';

interface AudioSettingsPanelProps {
  audio: LoadedAudio | null;
  edit: AudioEditSettings;
  exportSettings: AudioExportSettings;
  supported: Record<AudioFormat, boolean> | null;
  resultDuration: number;
  estimatedBytes: number | null;
  isPlaying: boolean;
  isExporting: boolean;
  onEditChange: (next: AudioEditSettings) => void;
  onExportSettingsChange: (next: AudioExportSettings) => void;
  onTogglePlay: () => void;
  onExport: () => void;
}

const TIME_STEP = 0.1;

const TimeField: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  onCommit: (seconds: number) => void;
}> = ({label, value, min, max, onCommit}) => {
  const [text, setText] = useState(formatAudioTime(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setText(formatAudioTime(value));
  }, [value, focused]);

  const commit = (raw: string) => {
    const parsed = parseAudioTime(raw);
    if (parsed === null) {
      setText(formatAudioTime(value));
      return;
    }
    onCommit(Math.max(min, Math.min(max, parsed)));
  };

  const step = (delta: number) => onCommit(Math.max(min, Math.min(max, value + delta)));

  return (
    <div className="min-w-0">
      <span className="mb-1 block text-[11px] font-medium text-slate-500">{label}</span>
      <div className="flex items-stretch rounded-md border border-slate-200 bg-white focus-within:border-indigo-500">
        <button
          type="button"
          onClick={() => step(-TIME_STEP)}
          aria-label={`${label} minus 0.1 seconds`}
          className="flex w-8 shrink-0 items-center justify-center text-slate-500 hover:bg-slate-50 hover:text-slate-900"
        >
          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <input
          type="text"
          inputMode="decimal"
          value={text}
          aria-label={label}
          onFocus={() => setFocused(true)}
          onChange={(e) => setText(e.target.value)}
          onBlur={(e) => {
            setFocused(false);
            commit(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          }}
          className="w-full min-w-0 bg-transparent py-2 text-center font-mono text-xs tabular-nums text-slate-900 focus:outline-none"
        />
        <button
          type="button"
          onClick={() => step(TIME_STEP)}
          aria-label={`${label} plus 0.1 seconds`}
          className="flex w-8 shrink-0 items-center justify-center text-slate-500 hover:bg-slate-50 hover:text-slate-900"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

const FadeRow: React.FC<{
  label: string;
  enabled: boolean;
  seconds: number;
  onChange: (enabled: boolean, seconds: number) => void;
}> = ({label, enabled, seconds, onChange}) => (
  <div className="space-y-1.5">
    <label className="flex items-center justify-between gap-3 cursor-pointer">
      <span className="text-xs font-medium text-slate-700">{label}</span>
      <input
        type="checkbox"
        checked={enabled}
        onChange={(e) => onChange(e.target.checked, seconds)}
        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
      />
    </label>
    {enabled && (
      <div className="flex items-center gap-3">
        <input
          type="range"
          min={0.1}
          max={10}
          step={0.1}
          value={seconds}
          onChange={(e) => onChange(true, Number(e.target.value))}
          aria-label={`${label} length`}
          className="vt-slider w-full"
        />
        <span className="w-10 shrink-0 text-right font-mono text-xs tabular-nums text-slate-900">
          {seconds.toFixed(1)}s
        </span>
      </div>
    )}
  </div>
);

export const AudioSettingsPanel: React.FC<AudioSettingsPanelProps> = ({
  audio,
  edit,
  exportSettings,
  supported,
  resultDuration,
  estimatedBytes,
  isPlaying,
  isExporting,
  onEditChange,
  onExportSettingsChange,
  onTogglePlay,
  onExport,
}) => {
  const duration = audio?.duration ?? 0;
  const formatInfo = getAudioFormatInfo(exportSettings.format);
  const sourceIsStereo = (audio?.buffer.numberOfChannels ?? 2) > 1;

  const trimSummary = `${edit.mode === 'extract' ? 'Extract' : 'Delete'} · ${formatAudioTime(edit.start, false)}–${formatAudioTime(edit.end, false)}`;
  const fadeSummary =
    [edit.fadeIn && `In ${edit.fadeInSeconds.toFixed(1)}s`, edit.fadeOut && `Out ${edit.fadeOutSeconds.toFixed(1)}s`]
      .filter(Boolean)
      .join(' · ') || 'Off';
  const exportSummary = `${formatInfo.label}${
    formatInfo.lossy ? ` · ${exportSettings.bitrate} kbps` : ` · ${exportSettings.wavBitDepth}-bit`
  }`;

  const selectFormat = (format: AudioFormat) => {
    const info = getAudioFormatInfo(format);
    onExportSettingsChange({
      ...exportSettings,
      format,
      bitrate: info.bitrates.includes(exportSettings.bitrate) ? exportSettings.bitrate : info.defaultBitrate,
    });
  };

  return (
    <aside
      aria-label="Audio output settings"
      className="flex flex-col rounded-xl border border-slate-200 bg-white lg:sticky lg:top-[84px] lg:max-h-[calc(100vh-104px)] overflow-hidden"
    >
      <div className="flex-1 overflow-y-auto">
        <CollapsibleSection title="Trim" summary={trimSummary} defaultOpen>
          <div role="radiogroup" aria-label="Trim mode" className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            {(['extract', 'delete'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={edit.mode === mode}
                onClick={() => onEditChange({...edit, mode})}
                className={`min-h-[36px] rounded-md px-2 text-xs font-medium transition-all ${
                  edit.mode === mode ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode === 'extract' ? 'Extract Selected' : 'Delete Selected'}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-500">
            {edit.mode === 'extract'
              ? 'Keeps only the highlighted part.'
              : 'Removes the highlighted part and joins the rest smoothly.'}
          </p>

          <div className="grid grid-cols-2 gap-2">
            <TimeField
              label="From"
              value={edit.start}
              min={0}
              max={Math.max(0, edit.end - 0.05)}
              onCommit={(start) => onEditChange({...edit, start})}
            />
            <TimeField
              label="To"
              value={edit.end}
              min={Math.min(duration, edit.start + 0.05)}
              max={duration}
              onCommit={(end) => onEditChange({...edit, end})}
            />
          </div>
          <button
            type="button"
            disabled={!audio}
            onClick={() => onEditChange({...edit, start: 0, end: duration})}
            className="text-[11px] font-medium text-indigo-600 hover:text-indigo-800 disabled:opacity-40"
          >
            Select whole file
          </button>
        </CollapsibleSection>

        <CollapsibleSection title="Fade" summary={fadeSummary} defaultOpen>
          <FadeRow
            label="Fade in"
            enabled={edit.fadeIn}
            seconds={edit.fadeInSeconds}
            onChange={(fadeIn, fadeInSeconds) => onEditChange({...edit, fadeIn, fadeInSeconds})}
          />
          <FadeRow
            label="Fade out"
            enabled={edit.fadeOut}
            seconds={edit.fadeOutSeconds}
            onChange={(fadeOut, fadeOutSeconds) => onEditChange({...edit, fadeOut, fadeOutSeconds})}
          />
        </CollapsibleSection>

        <CollapsibleSection title="Export & Quality" summary={exportSummary} defaultOpen>
          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-600">Output Format</span>
            <div className="grid grid-cols-4 gap-1.5">
              {AUDIO_FORMATS.map((fmt) => {
                const available = supported ? supported[fmt.id] : fmt.id === 'mp3' || fmt.id === 'wav';
                const active = exportSettings.format === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    disabled={!available}
                    title={available ? undefined : 'This browser cannot encode this format'}
                    onClick={() => selectFormat(fmt.id)}
                    className={`min-h-[36px] rounded-md border px-1.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                      active
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {fmt.label}
                  </button>
                );
              })}
            </div>
            {supported && (!supported.m4a || !supported.ogg) && (
              <p className="mt-1.5 text-[11px] text-slate-500">
                Greyed formats need a browser encoder this browser lacks. Chrome and Edge support all four.
              </p>
            )}
          </div>

          {formatInfo.lossy ? (
            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-600">Quality (bitrate)</span>
              <div className="grid grid-cols-4 gap-1.5">
                {formatInfo.bitrates.map((kbps) => (
                  <button
                    key={kbps}
                    type="button"
                    onClick={() => onExportSettingsChange({...exportSettings, bitrate: kbps})}
                    className={`min-h-[34px] rounded-md border px-1 text-[11px] font-medium tabular-nums transition-colors ${
                      exportSettings.bitrate === kbps
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {kbps} kbps
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-600">Bit depth</span>
              <div className="grid grid-cols-2 gap-1.5">
                {([16, 24] as const).map((depth) => (
                  <button
                    key={depth}
                    type="button"
                    onClick={() => onExportSettingsChange({...exportSettings, wavBitDepth: depth})}
                    className={`min-h-[34px] rounded-md border text-[11px] font-medium transition-colors ${
                      exportSettings.wavBitDepth === depth
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {depth}-bit{depth === 16 ? ' (standard)' : ' (studio)'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {sourceIsStereo && (
            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-600">Channels</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['stereo', 'mono'] as const).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => onExportSettingsChange({...exportSettings, channels: ch})}
                    className={`min-h-[34px] rounded-md border text-[11px] font-medium transition-colors ${
                      exportSettings.channels === ch
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {ch === 'stereo' ? 'Stereo' : 'Mono · smaller'}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label htmlFor="audio-filename" className="mb-1 block text-xs font-medium text-slate-600">
              Output Filename
            </label>
            <div className="flex items-center rounded-md border border-slate-200 bg-white focus-within:border-indigo-500">
              <input
                id="audio-filename"
                type="text"
                value={exportSettings.filename}
                onChange={(e) => onExportSettingsChange({...exportSettings, filename: e.target.value})}
                placeholder="vectortrim-audio"
                className="w-full min-w-0 bg-transparent px-2.5 py-2 text-xs text-slate-900 focus:outline-none"
              />
              <span className="border-l border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-500 shrink-0">
                .{formatInfo.extension}
              </span>
            </div>
          </div>
        </CollapsibleSection>
      </div>

      {/* Sticky export footer */}
      <div className="border-t border-slate-200 bg-slate-50/90 p-4 space-y-3">
        <div className="flex items-center gap-2 font-mono text-xs tabular-nums text-slate-700">
          {audio ? (
            <>
              <span className="font-sans text-slate-500">Final output</span>
              <span className="font-semibold text-slate-900">{formatAudioTime(resultDuration)}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>~{formatBytes(estimatedBytes)}</span>
            </>
          ) : (
            <span className="font-sans text-slate-500">Load audio to see the output</span>
          )}
        </div>

        <div className="grid grid-cols-[auto_1fr] gap-2">
          <button
            type="button"
            disabled={!audio}
            onClick={onTogglePlay}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-45 disabled:pointer-events-none transition-colors whitespace-nowrap"
          >
            {isPlaying ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            disabled={!audio || isExporting}
            onClick={onExport}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none transition-all whitespace-nowrap"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{isExporting ? 'Exporting...' : `Export ${formatInfo.label}`}</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
