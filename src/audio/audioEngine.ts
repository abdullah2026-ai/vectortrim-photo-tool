import type {AudioEditSettings, AudioFormat, ChannelMode, LoadedAudio} from './audioTypes';
import {extractAudioTrack, isVideoFile, MAX_VIDEO_MB} from './videoAudio';

/**
 * Limits keep phones from running out of memory: a decoded minute of stereo audio
 * takes about 23 MB of RAM, whatever the file size was (MP3 is ~10x smaller on disk).
 */
const MB = 1024 * 1024;
const MAX_AUDIO_MB = 50;
/** Total length of all clips together */
export const MAX_TOTAL_SECONDS = 10 * 60;

/** Short ramp applied to every cut edge so splices never click */
const EDGE_RAMP_SECONDS = 0.004;
/** Crossfade length used where Delete Selected joins the two remaining parts */
const JOIN_CROSSFADE_SECONDS = 0.012;

let sharedContext: AudioContext | null = null;

export function getAudioContext(): AudioContext {
  if (!sharedContext || sharedContext.state === 'closed') {
    sharedContext = new AudioContext();
  }
  return sharedContext;
}

function suggestFormat(extension: string, mime: string): AudioFormat {
  const ext = extension.toLowerCase();
  if (ext === 'mp3' || mime === 'audio/mpeg') return 'mp3';
  if (ext === 'wav' || ext === 'wave' || mime.includes('wav')) return 'wav';
  if (ext === 'm4a' || ext === 'aac' || ext === 'mp4' || mime.includes('mp4') || mime.includes('aac')) {
    return 'm4a';
  }
  if (ext === 'ogg' || ext === 'opus' || ext === 'oga' || mime.includes('ogg') || mime.includes('opus')) {
    return 'ogg';
  }
  // FLAC, WebM, AMR and anything else: WAV keeps full quality by default
  return 'wav';
}

export function tooLongMessage(name: string): string {
  return `"${name}" not added: all clips together can be up to ${MAX_TOTAL_SECONDS / 60} minutes, to keep phones from running out of memory.`;
}

/** The bytes to decode: the whole file for audio, only the audio track for video. */
async function readAudioBytes(file: File, isVideo: boolean): Promise<ArrayBuffer> {
  const maxMb = isVideo ? MAX_VIDEO_MB : MAX_AUDIO_MB;
  if (file.size > maxMb * MB) {
    throw new Error(`"${file.name}" is larger than ${maxMb} MB. Cut it into smaller parts first.`);
  }
  if (isVideo) {
    let tooLong = false;
    let bytes: ArrayBuffer | null = null;
    try {
      bytes = await extractAudioTrack(file, (seconds) => {
        tooLong = seconds > MAX_TOTAL_SECONDS;
        if (tooLong) throw new Error(tooLongMessage(file.name));
      });
    } catch (err) {
      // Small files get a second chance with the browser's own decoder below
      if (tooLong) throw err;
      if (file.size > MAX_AUDIO_MB * MB) throw new Error(`Could not read the audio in "${file.name}".`);
      return file.arrayBuffer();
    }
    if (!bytes) throw new Error(`"${file.name}" has no audio in it.`);
    return bytes;
  }
  return file.arrayBuffer();
}

/** Loads an audio file, or the audio of a video file. */
export async function decodeAudioFile(file: File): Promise<LoadedAudio> {
  const dot = file.name.lastIndexOf('.');
  const baseName = (dot > 0 ? file.name.slice(0, dot) : file.name) || 'audio';
  const extension = dot > 0 ? file.name.slice(dot + 1) : '';

  const isVideo = isVideoFile(file.type, extension);
  const bytes = await readAudioBytes(file, isVideo);
  let buffer: AudioBuffer;
  try {
    buffer = await getAudioContext().decodeAudioData(bytes);
  } catch {
    if (/^(amr|3gp|3gpp|3ga)$/i.test(extension)) {
      throw new Error(
        `"${file.name}" is an AMR/3GP phone recording, which browsers cannot open. In your recorder settings, choose M4A/AAC or MP3.`,
      );
    }
    throw new Error(
      `Could not read "${file.name}". This browser cannot decode that audio format.`,
    );
  }
  if (buffer.length === 0) {
    throw new Error(`"${file.name}" has no audio in it.`);
  }

  return {
    originalName: file.name,
    baseName,
    extension,
    fileSize: file.size,
    buffer,
    duration: buffer.duration,
    suggestedFormat: isVideo ? 'mp3' : suggestFormat(extension, file.type),
  };
}

/** Min/max peak pairs for drawing a waveform with `bucketCount` columns: the whole file, or a part of it. */
export function computePeaks(
  buffer: AudioBuffer,
  bucketCount: number,
  firstSample = 0,
  samplesPerBucket = buffer.length / Math.max(1, Math.floor(bucketCount)),
): Float32Array {
  const buckets = Math.max(1, Math.floor(bucketCount));
  const peaks = new Float32Array(buckets * 2);
  const channels = Array.from({length: buffer.numberOfChannels}, (_, c) => buffer.getChannelData(c));
  // Sampling stride keeps long files fast without visibly changing the shape
  const stride = Math.max(1, Math.floor(samplesPerBucket / 400));

  for (let b = 0; b < buckets; b++) {
    const from = Math.floor(firstSample + b * samplesPerBucket);
    const to = Math.min(buffer.length, Math.floor(firstSample + (b + 1) * samplesPerBucket));
    let min = 0;
    let max = 0;
    for (let i = from; i < to; i += stride) {
      for (const data of channels) {
        const v = data[i];
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
    peaks[b * 2] = min;
    peaks[b * 2 + 1] = max;
  }
  return peaks;
}

function clampSelection(start: number, end: number, duration: number) {
  const s = Math.max(0, Math.min(start, duration));
  const e = Math.max(s, Math.min(end, duration));
  return {start: s, end: e};
}

/** Length in seconds of the audio that Export will produce. */
export function getResultDuration(edit: AudioEditSettings, duration: number): number {
  const {start, end} = clampSelection(edit.start, edit.end, duration);
  return edit.mode === 'extract' ? end - start : duration - (end - start);
}

/** Maps a position in the edited result back to the original file's timeline. */
export function resultTimeToSource(t: number, edit: AudioEditSettings, duration: number): number {
  const {start, end} = clampSelection(edit.start, edit.end, duration);
  if (edit.mode === 'extract') return start + t;
  return t < start ? t : t + (end - start);
}

/** Maps a position on the original timeline into the edited result (null if it was cut). */
export function sourceTimeToResult(t: number, edit: AudioEditSettings, duration: number): number | null {
  const {start, end} = clampSelection(edit.start, edit.end, duration);
  if (edit.mode === 'extract') {
    return t >= start && t <= end ? t - start : null;
  }
  if (t < start) return t;
  if (t >= end) return t - (end - start);
  return null;
}

function applyRamp(data: Float32Array, from: number, length: number, fadeIn: boolean) {
  if (length <= 0) return;
  for (let i = 0; i < length; i++) {
    const g = i / length;
    // Equal-power curve sounds smoother than a straight line
    const gain = fadeIn ? Math.sin((g * Math.PI) / 2) : Math.cos((g * Math.PI) / 2);
    const idx = from + i;
    if (idx >= 0 && idx < data.length) data[idx] *= gain;
  }
}

/**
 * Builds the edited audio: Extract keeps the selection, Delete removes it and
 * crossfades the join. Fades and channel downmix are applied here so preview
 * playback and the exported file sound identical.
 */
export function renderEdit(
  source: AudioBuffer,
  edit: AudioEditSettings,
  channels: ChannelMode,
  withFades = true,
): AudioBuffer {
  const rate = source.sampleRate;
  const {start, end} = clampSelection(edit.start, edit.end, source.duration);
  const startIdx = Math.round(start * rate);
  const endIdx = Math.round(end * rate);
  const outChannels = channels === 'mono' ? 1 : source.numberOfChannels;

  const srcData = Array.from({length: source.numberOfChannels}, (_, c) => source.getChannelData(c));
  const getSource = (outChannel: number): Float32Array => {
    if (channels !== 'mono' || source.numberOfChannels === 1) return srcData[outChannel];
    const mixed = new Float32Array(source.length);
    for (const data of srcData) {
      for (let i = 0; i < data.length; i++) mixed[i] += data[i] / srcData.length;
    }
    return mixed;
  };

  let length: number;
  let segA = 0;
  let segB = 0;
  let overlap = 0;
  if (edit.mode === 'extract') {
    length = Math.max(1, endIdx - startIdx);
  } else {
    segA = startIdx;
    segB = source.length - endIdx;
    overlap =
      segA > 0 && segB > 0
        ? Math.min(Math.round(JOIN_CROSSFADE_SECONDS * rate), segA, segB)
        : 0;
    length = Math.max(1, segA + segB - overlap);
  }

  const out = new AudioBuffer({length, numberOfChannels: outChannels, sampleRate: rate});
  const edgeRamp = Math.min(Math.round(EDGE_RAMP_SECONDS * rate), Math.floor(length / 2));

  for (let c = 0; c < outChannels; c++) {
    const src = getSource(c);
    const dst = out.getChannelData(c);

    if (edit.mode === 'extract') {
      dst.set(src.subarray(startIdx, startIdx + length));
      if (startIdx > 0) applyRamp(dst, 0, edgeRamp, true);
      if (endIdx < source.length) applyRamp(dst, length - edgeRamp, edgeRamp, false);
    } else {
      dst.set(src.subarray(0, segA), 0);
      for (let i = 0; i < overlap; i++) {
        const g = i / overlap;
        const a = src[segA - overlap + i] * Math.cos((g * Math.PI) / 2);
        const b = src[endIdx + i] * Math.sin((g * Math.PI) / 2);
        dst[segA - overlap + i] = a + b;
      }
      dst.set(src.subarray(endIdx + overlap), segA);
    }

  }

  if (withFades) applyFades(out, edit);
  return out;
}

/** Applies the user's fade in / fade out in place (kept separate so clean-up can run before fades). */
export function applyFades(buffer: AudioBuffer, edit: AudioEditSettings): AudioBuffer {
  const rate = buffer.sampleRate;
  const length = buffer.length;
  const maxFade = Math.floor(length / 2);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const dst = buffer.getChannelData(c);
    if (edit.fadeIn) {
      applyRamp(dst, 0, Math.min(maxFade, Math.round(edit.fadeInSeconds * rate)), true);
    }
    if (edit.fadeOut) {
      const n = Math.min(maxFade, Math.round(edit.fadeOutSeconds * rate));
      applyRamp(dst, length - n, n, false);
    }
  }
  return buffer;
}

/** "mm:ss.cc" (or "h:mm:ss.cc" for long files) */
export function formatAudioTime(seconds: number, withCentis = true): string {
  // Work in whole centiseconds so 4.6 shows as 04.60, not 04.59 (float error)
  const totalCs = Math.round(Math.max(0, seconds) * 100);
  const cs = totalCs % 100;
  const totalS = withCentis ? Math.floor(totalCs / 100) : Math.floor(Math.max(0, seconds));
  const h = Math.floor(totalS / 3600);
  const m = Math.floor((totalS % 3600) / 60);
  const s = totalS % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  const base = h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  return withCentis ? `${base}.${String(cs).padStart(2, '0')}` : base;
}

/** Accepts "75", "1:15", "01:15.5", "1:01:15.25". Returns null when unreadable. */
export function parseAudioTime(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const parts = trimmed.split(':');
  if (parts.length > 3) return null;
  let total = 0;
  for (const part of parts) {
    if (!/^\d+(\.\d+)?$/.test(part)) return null;
    total = total * 60 + Number(part);
  }
  return Number.isFinite(total) ? total : null;
}

export function estimateAudioBytes(
  seconds: number,
  format: AudioFormat,
  bitrateKbps: number,
  sampleRate: number,
  channels: number,
  wavBitDepth: 16 | 24,
): number {
  if (format === 'wav') {
    return Math.round(seconds * sampleRate) * channels * (wavBitDepth / 8) + 44;
  }
  return Math.round((seconds * bitrateKbps * 1000) / 8);
}
