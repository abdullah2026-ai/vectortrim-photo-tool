export type CleanupPresetId = 'light' | 'voice' | 'podcast' | 'custom';

export interface CleanupSettings {
  /** Master switch. Off by default so songs are never processed by accident. */
  enabled: boolean;
  preset: CleanupPresetId;
  /** 0-100: how much of the RNNoise-cleaned signal replaces the original */
  noise: number;
  /** High-pass filter that removes low rumble, handling and wind noise */
  rumble: boolean;
  /** 0-100: softens harsh "s" / "sh" sounds */
  deess: number;
  /** 0-100: compression that evens out loud and quiet parts */
  leveler: number;
  /** 0-100: presence lift that makes the voice clearer */
  clarity: number;
}

export interface NormalizeSettings {
  enabled: boolean;
  /** Integrated loudness target in LUFS */
  target: number;
}

export const CLEANUP_PRESETS: Record<
  Exclude<CleanupPresetId, 'custom'>,
  {label: string; values: Pick<CleanupSettings, 'noise' | 'rumble' | 'deess' | 'leveler' | 'clarity'>}
> = {
  light: {label: 'Light', values: {noise: 50, rumble: true, deess: 0, leveler: 20, clarity: 0}},
  voice: {label: 'Voice clean', values: {noise: 80, rumble: true, deess: 35, leveler: 35, clarity: 30}},
  podcast: {label: 'Podcast', values: {noise: 90, rumble: true, deess: 50, leveler: 55, clarity: 45}},
};

export const DEFAULT_CLEANUP: CleanupSettings = {
  enabled: false,
  preset: 'voice',
  ...CLEANUP_PRESETS.voice.values,
};

export const LOUDNESS_TARGETS = [
  {value: -14, label: '-14 LUFS', hint: 'Reels / YouTube'},
  {value: -16, label: '-16 LUFS', hint: 'Podcast / voice'},
  {value: -18, label: '-18 LUFS', hint: 'Softer'},
];

export const DEFAULT_NORMALIZE: NormalizeSettings = {enabled: false, target: -14};

export function isCleanupActive(c: CleanupSettings): boolean {
  return c.enabled && (c.noise > 0 || c.rumble || c.deess > 0 || c.leveler > 0 || c.clarity > 0);
}
