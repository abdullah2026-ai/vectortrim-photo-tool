import type {AudioCodec} from 'mediabunny';
import type {AudioExportSettings, AudioFormat} from './audioTypes';
import {getAudioFormatInfo} from './audioTypes';

const MIME_TYPES: Record<AudioFormat, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
};

let mp3Registered = false;

/** Loads the encoding library only when an export (or support check) actually happens. */
async function loadMediabunny() {
  return import('mediabunny');
}

export async function ensureMp3Encoder() {
  if (mp3Registered) return;
  const {canEncodeAudio} = await loadMediabunny();
  if (!(await canEncodeAudio('mp3'))) {
    const {registerMp3Encoder} = await import('@mediabunny/mp3-encoder');
    registerMp3Encoder();
  }
  mp3Registered = true;
}

function codecFor(format: AudioFormat, wavBitDepth: 16 | 24): AudioCodec {
  switch (format) {
    case 'mp3':
      return 'mp3';
    case 'm4a':
      return 'aac';
    case 'ogg':
      return 'opus';
    case 'wav':
      return wavBitDepth === 24 ? 'pcm-s24' : 'pcm-s16';
  }
}

/**
 * Which formats this browser can produce. MP3 and WAV always work (MP3 ships its
 * own encoder); M4A/AAC and OGG/Opus depend on the browser's built-in encoders.
 */
export async function detectSupportedFormats(): Promise<Record<AudioFormat, boolean>> {
  const result: Record<AudioFormat, boolean> = {mp3: true, wav: true, m4a: false, ogg: false};
  // Uses the browser's own WebCodecs check so the encoding library is not downloaded until export
  if (typeof AudioEncoder === 'undefined') return result;
  const check = async (codec: string) => {
    try {
      const res = await AudioEncoder.isConfigSupported({
        codec,
        sampleRate: 48000,
        numberOfChannels: 2,
        bitrate: 128_000,
      });
      return res.supported === true;
    } catch {
      return false;
    }
  };
  const [aac, opus] = await Promise.all([check('mp4a.40.2'), check('opus')]);
  result.m4a = aac;
  result.ogg = opus;
  return result;
}

/**
 * Browser AAC/Opus encoders differ in which bitrates they accept (Chrome on
 * Windows tops out at 192 kbps AAC). Use the chosen bitrate when possible,
 * otherwise the highest lower one that works.
 */
async function pickSupportedBitrate(
  format: 'm4a' | 'ogg',
  wantedKbps: number,
  sampleRate: number,
  numberOfChannels: number,
): Promise<number> {
  if (typeof AudioEncoder === 'undefined') return wantedKbps;
  const codec = format === 'm4a' ? 'mp4a.40.2' : 'opus';
  const candidates = [wantedKbps, 256, 192, 160, 128, 96, 64].filter((k) => k <= wantedKbps);
  for (const kbps of candidates) {
    try {
      const res = await AudioEncoder.isConfigSupported({
        codec,
        sampleRate,
        numberOfChannels,
        bitrate: kbps * 1000,
      });
      if (res.supported) return kbps;
    } catch {
      // try the next lower bitrate
    }
  }
  return wantedKbps;
}

export async function encodeAudioBuffer(
  buffer: AudioBuffer,
  settings: AudioExportSettings,
): Promise<Blob> {
  const {format, bitrate, wavBitDepth} = settings;
  if (format === 'mp3') await ensureMp3Encoder();

  const {
    Output,
    BufferTarget,
    AudioBufferSource,
    Mp3OutputFormat,
    Mp4OutputFormat,
    OggOutputFormat,
    WavOutputFormat,
    Quality,
  } = await loadMediabunny();

  const outputFormat =
    format === 'mp3'
      ? new Mp3OutputFormat()
      : format === 'm4a'
        ? new Mp4OutputFormat()
        : format === 'ogg'
          ? new OggOutputFormat()
          : new WavOutputFormat();

  const info = getAudioFormatInfo(format);
  const sampleRate = format === 'ogg' ? 48000 : buffer.sampleRate;
  const kbps =
    format === 'm4a' || format === 'ogg'
      ? await pickSupportedBitrate(format, bitrate, sampleRate, buffer.numberOfChannels)
      : bitrate;
  const source = new AudioBufferSource({
    codec: codecFor(format, wavBitDepth),
    ...(info.lossy ? {quality: new Quality({bitrate: kbps * 1000})} : {}),
    // Opus only runs at 48 kHz; everything else keeps the decoded rate
    ...(format === 'ogg' ? {transform: {sampleRate: 48000}} : {}),
  });

  const target = new BufferTarget();
  const output = new Output({format: outputFormat, target});
  output.addAudioTrack(source);
  await output.start();
  await source.add(buffer);
  await output.finalize();

  if (!target.buffer) {
    throw new Error('Encoding finished without producing a file.');
  }
  return new Blob([target.buffer], {type: MIME_TYPES[format]});
}

export function audioMimeType(format: AudioFormat): string {
  return MIME_TYPES[format];
}
