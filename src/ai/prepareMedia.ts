import {ensureMp3Encoder} from '../audio/audioEncoder';
import {isVideoFile, MAX_VIDEO_MB} from '../audio/videoAudio';
import type {LoadedImageAsset} from '../types/editor';
import {canvasToBlob, loadHtmlImage} from '../utils/rasterProcessor';
import {AiError} from './aiClient';
import type {AiProvider} from './aiKeys';

const MB = 1024 * 1024;
/** Plenty for speech, and an hour is only about 14 MB */
const SPEECH_BITRATE = 32_000;

/** Files up to this size are sent as they are. Bigger ones are shrunk first, to save the user's data. */
const SEND_AS_IS_BYTES = 1.5 * MB;

/**
 * What each AI takes, by file extension; anything else is converted to MP3 first.
 * Groq's free limit is 25 MB. Gemini's is 20 MB for the request, where files grow by a third.
 */
const AUDIO_RULES: Record<AiProvider, {maxBytes: number; types: Record<string, string>}> = {
  groq: {
    maxBytes: 24 * MB,
    types: {mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', flac: 'audio/flac'},
  },
  gemini: {
    maxBytes: 14 * MB,
    types: {mp3: 'audio/mp3', wav: 'audio/wav', ogg: 'audio/ogg', flac: 'audio/flac'},
  },
};

/** Small mono MP3 of the sound in an audio or video file, made on the device. */
async function toSpeechMp3(file: File, signal: AbortSignal): Promise<ArrayBuffer> {
  await ensureMp3Encoder();
  const {ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp3OutputFormat, Output, Quality} = await import('mediabunny');
  const input = new Input({source: new BlobSource(file), formats: ALL_FORMATS});
  try {
    if (!(await input.getPrimaryAudioTrack())) throw new AiError('That file has no sound in it.');
    const target = new BufferTarget();
    const conversion = await Conversion.init({
      input,
      output: new Output({format: new Mp3OutputFormat(), target}),
      tracks: 'primary',
      video: {discard: true},
      audio: {codec: 'mp3', numberOfChannels: 1, sampleRate: 16_000, quality: new Quality({bitrate: SPEECH_BITRATE}), forceTranscode: true},
      // The file's title, artist and cover are nobody else's business
      tags: {},
      showWarnings: false,
    });
    if (!conversion.isValid) throw new AiError('This browser cannot read the sound in that file.');
    signal.throwIfAborted();
    signal.addEventListener('abort', () => void conversion.cancel(), {once: true});
    await conversion.execute();
    if (!target.buffer) throw new AiError('The sound could not be read.');
    return target.buffer;
  } finally {
    input.dispose();
  }
}

/** Makes an audio or video file small enough to send. The name is replaced, so it is not sent. */
export async function prepareAudio(file: File, provider: AiProvider, signal: AbortSignal): Promise<File> {
  if (file.size === 0) throw new AiError('The selected file is empty.');
  if (file.size > MAX_VIDEO_MB * MB) throw new AiError(`That file is over ${MAX_VIDEO_MB} MB.`);
  const {maxBytes, types} = AUDIO_RULES[provider];
  const found = file.name.split('.').pop()?.toLowerCase() ?? '';
  // WhatsApp voice notes are Ogg files named .opus
  const extension = found === 'opus' || found === 'oga' ? 'ogg' : found;
  const type = types[extension];
  const original =
    type && file.size <= maxBytes && !isVideoFile(file.type, extension) ? new File([file], `audio.${extension}`, {type}) : null;
  if (original && original.size <= SEND_AS_IS_BYTES) return original;

  let mp3: ArrayBuffer;
  try {
    mp3 = await toSpeechMp3(file, signal);
  } catch (err) {
    if (signal.aborted) throw err;
    if (original) return original;
    if (err instanceof AiError) throw err;
    throw new AiError('That file could not be opened as audio or video.');
  }
  signal.throwIfAborted();
  // A long voice note can already be smaller than the MP3
  if (original && original.size <= mp3.byteLength) return original;
  if (mp3.byteLength > maxBytes) {
    const minutes = Math.floor((maxBytes * 8) / SPEECH_BITRATE / 60);
    throw new AiError(`That is too long. The limit is about ${minutes} minutes; cut it into parts first.`);
  }
  return new File([mp3], 'audio.mp3', {type: types.mp3});
}

/** By area and not by side, so a long phone screenshot stays readable */
const MAX_PIXELS = 8_000_000;

/** A JPEG on white. Drawing it again also drops hidden details such as the place of a photo. */
export async function prepareImage(asset: LoadedImageAsset): Promise<Blob> {
  const image = await loadHtmlImage(asset.previewUrl);
  const scale = Math.min(1, Math.sqrt(MAX_PIXELS / (asset.naturalWidth * asset.naturalHeight)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(asset.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(asset.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('The image could not be prepared.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvasToBlob(canvas, 'image/jpeg', 0.88);
}
