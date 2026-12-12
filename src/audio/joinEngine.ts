import {getResultDuration, renderEdit} from './audioEngine';
import type {AudioEditSettings, ChannelMode, LoadedAudio, TrimMode} from './audioTypes';

export interface ClipTrim {
  mode: TrimMode;
  start: number;
  end: number;
}

export interface AudioClip {
  id: string;
  audio: LoadedAudio;
  trim: ClipTrim;
}

export type JoinType = 'pause' | 'crossfade' | 'direct';

/** How clip i connects to clip i + 1 */
export interface ClipJoin {
  type: JoinType;
  seconds: number;
}

export interface Segment {
  clipId: string;
  /** Where this clip starts in the joined result, in seconds */
  start: number;
  duration: number;
}

/** Tiny overlap used for "direct" joins so the splice never clicks */
const DIRECT_OVERLAP = 0.012;

export const DEFAULT_JOIN: ClipJoin = {type: 'pause', seconds: 0.5};

const NO_FADES = {fadeIn: false, fadeInSeconds: 0, fadeOut: false, fadeOutSeconds: 0};

export function clipEdit(clip: AudioClip): AudioEditSettings {
  return {...clip.trim, ...NO_FADES};
}

export function clipDuration(clip: AudioClip): number {
  return getResultDuration(clipEdit(clip), clip.audio.duration);
}

/** Seconds that the two clips overlap (crossfade / direct), 0 for a pause */
function overlapSeconds(join: ClipJoin, a: number, b: number): number {
  const wanted = join.type === 'crossfade' ? join.seconds : join.type === 'direct' ? DIRECT_OVERLAP : 0;
  return Math.max(0, Math.min(wanted, a / 2, b / 2));
}

/** Timeline of the joined result without rendering any audio. */
export function computeLayout(clips: AudioClip[], joins: ClipJoin[]): {segments: Segment[]; total: number} {
  const segments: Segment[] = [];
  let cursor = 0;
  clips.forEach((clip, i) => {
    const duration = clipDuration(clip);
    if (i > 0) {
      const join = joins[i - 1] ?? DEFAULT_JOIN;
      const prev = segments[i - 1];
      if (join.type === 'pause') cursor += Math.max(0, join.seconds);
      else cursor -= overlapSeconds(join, prev.duration, duration);
    }
    segments.push({clipId: clip.id, start: cursor, duration});
    cursor += duration;
  });
  return {segments, total: Math.max(0, cursor)};
}

/** Renders every clip's trim and joins them with pauses or equal-power crossfades (no user fades). */
export function renderJoined(clips: AudioClip[], joins: ClipJoin[], channels: ChannelMode): AudioBuffer {
  const parts = clips.map((clip) => renderEdit(clip.audio.buffer, clipEdit(clip), channels, false));
  if (parts.length === 1) return parts[0];

  const rate = parts[0].sampleRate;
  const outChannels = channels === 'mono' ? 1 : Math.max(...parts.map((p) => p.numberOfChannels));
  const {segments, total} = computeLayout(clips, joins);
  const length = Math.max(1, Math.round(total * rate));
  const out = new AudioBuffer({length, numberOfChannels: outChannels, sampleRate: rate});

  parts.forEach((part, i) => {
    const offset = Math.round(segments[i].start * rate);
    const fadeInLen = i > 0 && joins[i - 1]?.type !== 'pause'
      ? Math.round(overlapSeconds(joins[i - 1], segments[i - 1].duration, segments[i].duration) * rate)
      : 0;
    const fadeOutLen = i < parts.length - 1 && joins[i]?.type !== 'pause'
      ? Math.round(overlapSeconds(joins[i], segments[i].duration, segments[i + 1].duration) * rate)
      : 0;

    for (let c = 0; c < outChannels; c++) {
      // Mono clips feed both stereo channels
      const src = part.getChannelData(Math.min(c, part.numberOfChannels - 1));
      const dst = out.getChannelData(c);
      for (let s = 0; s < src.length; s++) {
        const idx = offset + s;
        if (idx < 0 || idx >= length) continue;
        let gain = 1;
        if (s < fadeInLen) gain *= Math.sin(((s / fadeInLen) * Math.PI) / 2);
        const fromEnd = src.length - 1 - s;
        if (fromEnd < fadeOutLen) gain *= Math.sin(((fromEnd / fadeOutLen) * Math.PI) / 2);
        dst[idx] += src[s] * gain;
      }
    }
  });
  return out;
}
