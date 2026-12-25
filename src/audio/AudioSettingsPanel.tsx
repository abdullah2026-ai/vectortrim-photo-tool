import {Download, Loader2, Minus, Pause, Play, Plus, Sparkles} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {CollapsibleSection} from '../components/CollapsibleSection';
import {formatBytes} from '../utils/formatters';
import {formatAudioTime, parseAudioTime} from './audioEngine';
import type {AudioEditSettings, AudioExportSettings, AudioFormat, LoadedAudio} from './audioTypes';
import {AUDIO_FORMATS, getAudioFormatInfo} from './audioTypes';
import type {CleanupPresetId, CleanupSettings, NormalizeSettings} from './cleanup/cleanupTypes';
import {CLEANUP_PRESETS, LOUDNESS_TARGETS, isCleanupActive} from './cleanup/cleanupTypes';

interface AudioSettingsPanelProps {
  audio: LoadedAudio | null;
  edit: AudioEditSettings;
  exportSettings: AudioExportSettings;
  supported: Record<AudioFormat, boolean> | null;
  resultDuration: number;
  estimatedBytes: number | null;
  isPlaying: boolean;
  isExporting: boolean;
  processing: number | null;
  cleanup: CleanupSettings;
  normalize: NormalizeSettings;
  onCleanupChange: (next: CleanupSettings) => void;
  onNormalizeChange: (next: NormalizeSettings) => void;
  onEditChange: (next: AudioEditSettings) => void;
  onExportSettingsChange: (next: AudioExportSettings) => void;
  onTogglePlay: () => void;
  onExport: () => void;
  shareButton: React.ReactNode;
}

const TIME_STEP = 0.1;

/** Per-control colour: [light theme, dark theme]. Dark shades are brighter and glow. */
const ACCENTS = {
  fade: ['#059669', '#34d399'],
  noise: ['#2563eb', '#60a5fa'],
  deess: ['#ca8a04', '#facc15'],
  leveler: ['#b45309', '#f59e0b'],
  clarity: ['#0891b2', '#22d3ee'],
  rumble: ['#7c3aed', '#a78bfa'],
} as const;

type AccentName = keyof typeof ACCENTS;

function accentStyle(name: AccentName, fill?: number): React.CSSProperties {
  const [light, dark] = ACCENTS[name];
  return {
    '--vt-accent': light,
    '--vt-accent-dark': dark,
    ...(fill !== undefined ? {'--vt-fill': `${Math.round(fill * 100)}%`} : {}),
  } as React.CSSProperties;
}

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
          className="w-full min-w-0 bg-transparent py-2 text-center font-mono text-base sm:text-xs tabular-nums text-slate-900 focus:outline-none"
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

const FADE_MIN = 0.1;
const FADE_MAX = 10;

const FadeRow: React.FC<{
  label: string;
  enabled: boolean;
  seconds: number;
  onChange: (enabled: boolean, seconds: number) => void;
}> = ({label, enabled, seconds, onChange}) => (
  <div className="space-y-1.5" style={{'--vt-fill': `${((seconds - FADE_MIN) / (FADE_MAX - FADE_MIN)) * 100}%`} as React.CSSProperties}>
    <label className="flex items-center justify-between gap-3 cursor-pointer">
      <span className="text-xs font-medium text-slate-700">{label}</span>
      <input
        type="checkbox"
        checked={enabled}
        onChange={(e) => onChange(e.target.checked, seconds)}
        className="h-4 w-4 rounded border-slate-300"
      />
    </label>
    {enabled && (
      <div className="flex items-center gap-3">
        <input
          type="range"
          min={FADE_MIN}
          max={FADE_MAX}
          step={0.1}
          value={seconds}
          onChange={(e) => onChange(true, Number(e.target.value))}
          aria-label={`${label} length`}
          className="vt-slider w-full"
        />
        <span className="vt-accent-text w-10 shrink-0 text-right font-mono text-xs font-semibold tabular-nums">
          {seconds.toFixed(1)}s
        </span>
      </div>
    )}
  </div>
);

const LevelSlider: React.FC<{
  label: string;
  hint: string;
  value: number;
  accent: AccentName;
  onChange: (value: number) => void;
}> = ({label, hint, value, accent, onChange}) => (
  <div className="vt-accent vt-accent-line space-y-1 pl-3" style={accentStyle(accent, value / 100)}>
    <div className="flex items-baseline justify-between gap-2 text-xs">
      <span className="font-medium text-slate-700">{label}</span>
      <span className={`font-mono tabular-nums ${value === 0 ? 'text-slate-400' : 'vt-accent-text font-semibold'}`}>
        {value === 0 ? 'Off' : `${value}%`}
      </span>
    </div>
    <input
      type="range"
      min={0}
      max={100}
      step={5}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      aria-label={label}
      className="vt-slider w-full"
    />
    <p className="text-[11px] text-slate-500">{hint}</p>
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
  processing,
  cleanup,
  normalize,
  onCleanupChange,
  onNormalizeChange,
  onEditChange,
  onExportSettingsChange,
  onTogglePlay,
  onExport,
  shareButton,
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

  const cleanOn = isCleanupActive(cleanup);
  const cleanupSummary =
    [cleanOn && (cleanup.preset === 'custom' ? 'Custom' : CLEANUP_PRESETS[cleanup.preset].label), normalize.enabled && `${normalize.target} LUFS`]
      .filter(Boolean)
      .join(' · ') || 'Off';

  // Moving any slider turns the preset into "Custom"
  const setCleanupValue = (patch: Partial<CleanupSettings>) =>
    onCleanupChange({...cleanup, ...patch, preset: 'custom'});

  const applyPreset = (id: Exclude<CleanupPresetId, 'custom'>) =>
    onCleanupChange({...cleanup, ...CLEANUP_PRESETS[id].values, preset: id});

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
          <div className="vt-accent vt-accent-box space-y-3 rounded-lg p-3" style={accentStyle('fade')}>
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
          </div>
        </CollapsibleSection>

        <CollapsibleSection title="Clean-up" summary={cleanupSummary} defaultOpen>
          <label className="flex items-start justify-between gap-3 cursor-pointer">
            <span>
              <span className="block text-xs font-medium text-slate-800">Voice clean-up</span>
              <span className="block text-[11px] text-slate-500">
                For voice recordings. Leave off when cutting songs.
              </span>
            </span>
            <input
              type="checkbox"
              checked={cleanup.enabled}
              onChange={(e) => onCleanupChange({...cleanup, enabled: e.target.checked})}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
          </label>

          {cleanup.enabled && (
            <div className="space-y-3.5 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
              <div>
                <span className="mb-1.5 block text-xs font-medium text-slate-600">Preset</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(Object.keys(CLEANUP_PRESETS) as Array<keyof typeof CLEANUP_PRESETS>).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => applyPreset(id)}
                      className={`min-h-[34px] rounded-md border px-1 text-[11px] font-medium transition-colors ${
                        cleanup.preset === id
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {CLEANUP_PRESETS[id].label}
                    </button>
                  ))}
                </div>
                {cleanup.preset === 'custom' && (
                  <p className="mt-1 text-[11px] text-slate-500">Custom settings</p>
                )}
              </div>

              <LevelSlider
                label="Noise cancel"
                accent="noise"
                hint="Removes fan, AC and room noise (AI, runs on this device)."
                value={cleanup.noise}
                onChange={(noise) => setCleanupValue({noise})}
              />
              <LevelSlider
                label="De-ess"
                accent="deess"
                hint="Softens sharp “s” and “sh” sounds."
                value={cleanup.deess}
                onChange={(deess) => setCleanupValue({deess})}
              />
              <LevelSlider
                label="Leveler"
                accent="leveler"
                hint="Evens out loud and quiet parts."
                value={cleanup.leveler}
                onChange={(leveler) => setCleanupValue({leveler})}
              />
              <LevelSlider
                label="Clarity"
                accent="clarity"
                hint="Brings the voice slightly forward."
                value={cleanup.clarity}
                onChange={(clarity) => setCleanupValue({clarity})}
              />
              <label
                className="vt-accent vt-accent-line flex items-center justify-between gap-3 cursor-pointer pl-3"
                style={accentStyle('rumble')}
              >
                <span>
                  <span className="block text-xs font-medium text-slate-700">Rumble cut</span>
                  <span className="block text-[11px] text-slate-500">Removes low hum, wind and handling noise.</span>
                </span>
                <input
                  type="checkbox"
                  checked={cleanup.rumble}
                  onChange={(e) => setCleanupValue({rumble: e.target.checked})}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
              </label>
            </div>
          )}

          <label className="flex items-start justify-between gap-3 cursor-pointer pt-1">
            <span>
              <span className="block text-xs font-medium text-slate-800">Normalize loudness</span>
              <span className="block text-[11px] text-slate-500">Sets an even volume. Safe for songs too.</span>
            </span>
            <input
              type="checkbox"
              checked={normalize.enabled}
              onChange={(e) => onNormalizeChange({...normalize, enabled: e.target.checked})}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
          </label>
          {normalize.enabled && (
            <div className="grid grid-cols-3 gap-1.5">
              {LOUDNESS_TARGETS.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => onNormalizeChange({...normalize, target: t.value})}
                  className={`min-h-[40px] rounded-md border px-1 py-1 text-[11px] font-medium leading-tight transition-colors ${
                    normalize.target === t.value
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="block tabular-nums">{t.label}</span>
                  <span className="block text-[10px] font-normal text-slate-500">{t.hint}</span>
                </button>
              ))}
            </div>
          )}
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
                className="w-full min-w-0 bg-transparent px-2.5 py-2 text-base sm:text-xs text-slate-900 focus:outline-none"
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

        {cleanOn && audio && (
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-indigo-700">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Voice clean ON
            {normalize.enabled && <span className="text-slate-500">· {normalize.target} LUFS</span>}
          </p>
        )}

        <div className="grid grid-cols-[auto_1fr_auto] gap-2">
          <button
            type="button"
            disabled={!audio || processing !== null}
            onClick={onTogglePlay}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-45 disabled:pointer-events-none transition-colors whitespace-nowrap"
          >
            {isPlaying ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            disabled={!audio || isExporting || processing !== null}
            onClick={onExport}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none transition-all whitespace-nowrap"
          >
            {isExporting || processing !== null ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {processing !== null
                ? `Cleaning ${Math.round(processing * 100)}%`
                : isExporting
                  ? 'Exporting...'
                  : `Export ${formatInfo.label}`}
            </span>
          </button>
          {shareButton}
        </div>
      </div>
    </aside>
  );
};
