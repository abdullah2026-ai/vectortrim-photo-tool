import type {CleanupSettings, NormalizeSettings} from './cleanupTypes';
import {isCleanupActive} from './cleanupTypes';
import type {DenoiseResponse} from './rnnoiseWorker';

const RNNOISE_RATE = 48000;

export type ProgressFn = (fraction: number) => void;

function copyBuffer(src: AudioBuffer): AudioBuffer {
  const out = new AudioBuffer({
    length: src.length,
    numberOfChannels: src.numberOfChannels,
    sampleRate: src.sampleRate,
  });
  for (let c = 0; c < src.numberOfChannels; c++) out.copyToChannel(src.getChannelData(c), c);
  return out;
}

/** Runs a Web Audio graph offline: `build` wires nodes between the source and the destination. */
async function renderOffline(
  input: AudioBuffer,
  sampleRate: number,
  build: (ctx: OfflineAudioContext, source: AudioNode) => AudioNode,
  extraSamples = 0,
): Promise<AudioBuffer> {
  const length = Math.max(1, Math.round((input.length * sampleRate) / input.sampleRate)) + extraSamples;
  const ctx = new OfflineAudioContext(input.numberOfChannels, length, sampleRate);
  const source = ctx.createBufferSource();
  source.buffer = input;
  build(ctx, source).connect(ctx.destination);
  source.start();
  return ctx.startRendering();
}

const compressorDelayCache = new Map<number, number>();

/**
 * Browsers' DynamicsCompressorNode looks ahead (about 6 ms in Chrome), which
 * shifts the audio. Measure it once per sample rate with a quiet click so the
 * shift can be removed exactly, whatever the browser.
 */
async function getCompressorDelay(sampleRate: number): Promise<number> {
  const cached = compressorDelayCache.get(sampleRate);
  if (cached !== undefined) return cached;
  const length = Math.round(sampleRate * 0.05);
  const ctx = new OfflineAudioContext(1, length, sampleRate);
  const click = ctx.createBuffer(1, length, sampleRate);
  click.getChannelData(0)[0] = 0.01;
  const src = ctx.createBufferSource();
  src.buffer = click;
  const comp = ctx.createDynamicsCompressor();
  src.connect(comp);
  comp.connect(ctx.destination);
  src.start();
  const out = (await ctx.startRendering()).getChannelData(0);
  let delay = 0;
  let max = 0;
  for (let i = 0; i < out.length; i++) {
    if (Math.abs(out[i]) > max) {
      max = Math.abs(out[i]);
      delay = i;
    }
  }
  compressorDelayCache.set(sampleRate, delay);
  return delay;
}

/** Removes `delay` samples from the start and trims to `length`. */
function dropLeading(buffer: AudioBuffer, delay: number, length: number): AudioBuffer {
  const out = new AudioBuffer({length, numberOfChannels: buffer.numberOfChannels, sampleRate: buffer.sampleRate});
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    out.copyToChannel(buffer.getChannelData(c).subarray(delay, delay + length), c);
  }
  return out;
}

/**
 * Noise level → how much of the original stays in. The level works in dB so it
 * feels even: 40 % ≈ -12 dB of noise, 70 % ≈ -21 dB, 100 % ≈ -30 dB.
 */
function noiseLevelToDryGain(level: number): number {
  return Math.pow(10, -((level / 100) * 30) / 20);
}

function runDenoise(channels: Float32Array[], dryGain: number, onProgress: ProgressFn): Promise<Float32Array[]> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./rnnoiseWorker.ts', import.meta.url), {type: 'module'});
    worker.onmessage = (event: MessageEvent<DenoiseResponse>) => {
      const msg = event.data;
      if (msg.type === 'progress') {
        onProgress(msg.value);
      } else if (msg.type === 'done') {
        worker.terminate();
        resolve(msg.channels);
      } else {
        worker.terminate();
        reject(new Error(msg.message));
      }
    };
    worker.onerror = (e) => {
      worker.terminate();
      reject(new Error(e.message || 'Noise cancellation worker failed to start.'));
    };
    worker.postMessage({channels, dryGain}, channels.map((c) => c.buffer));
  });
}

/**
 * Voice clean-up chain:
 * rumble cut → leveler → RNNoise (blended by level) → de-ess → clarity.
 * The leveler runs before RNNoise so any noise it lifts in quiet gaps is
 * removed afterwards. Output keeps the input's length, channels and rate.
 */
export async function applyCleanup(
  input: AudioBuffer,
  settings: CleanupSettings,
  onProgress: ProgressFn,
): Promise<AudioBuffer> {
  if (!isCleanupActive(settings)) return input;
  const originalRate = input.sampleRate;
  const needsDenoise = settings.noise > 0;
  let work = input;

  // Stage 1: rumble cut + leveler, resampled to RNNoise's 48 kHz when needed
  if (settings.rumble || settings.leveler > 0 || (needsDenoise && originalRate !== RNNOISE_RATE)) {
    const rate = needsDenoise ? RNNOISE_RATE : originalRate;
    const targetLength = Math.round((work.length * rate) / work.sampleRate);
    const delay = settings.leveler > 0 ? await getCompressorDelay(rate) : 0;
    const rendered = await renderOffline(
      work,
      rate,
      (ctx, src) => {
        let node: AudioNode = src;
        if (settings.rumble) {
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = 80;
          hp.Q.value = 0.707;
          node.connect(hp);
          node = hp;
        }
        if (settings.leveler > 0) {
          const amount = settings.leveler / 100;
          const comp = ctx.createDynamicsCompressor();
          comp.threshold.value = -12 - amount * 18; // -12 dB … -30 dB
          comp.ratio.value = 1.5 + amount * 3; // 1.5:1 … 4.5:1
          comp.knee.value = 8;
          comp.attack.value = 0.005;
          comp.release.value = 0.2;
          // No extra makeup gain: the browser compressor already adds its own
          node.connect(comp);
          node = comp;
        }
        return node;
      },
      delay,
    );
    work = dropLeading(rendered, delay, targetLength);
  }
  onProgress(0.05);

  // Stage 2: RNNoise in a worker
  if (needsDenoise) {
    const channels = Array.from({length: work.numberOfChannels}, (_, c) => work.getChannelData(c).slice());
    const cleaned = await runDenoise(channels, noiseLevelToDryGain(settings.noise), (p) =>
      onProgress(0.05 + p * 0.85),
    );
    const next = new AudioBuffer({length: work.length, numberOfChannels: work.numberOfChannels, sampleRate: work.sampleRate});
    cleaned.forEach((data, c) => next.copyToChannel(new Float32Array(data), c));
    work = next;
  }
  onProgress(0.9);

  // Stage 3: tone shaping, back at the original sample rate
  const needsTone = settings.deess > 0 || settings.clarity > 0;
  if (needsTone || work.sampleRate !== originalRate) {
    work = await renderOffline(work, originalRate, (ctx, src) => {
      let node: AudioNode = src;
      if (settings.deess > 0) {
        const deess = ctx.createBiquadFilter();
        deess.type = 'peaking';
        deess.frequency.value = 6500;
        deess.Q.value = 1.6;
        deess.gain.value = -(settings.deess / 100) * 8;
        node.connect(deess);
        node = deess;
      }
      if (settings.clarity > 0) {
        const presence = ctx.createBiquadFilter();
        presence.type = 'peaking';
        presence.frequency.value = 3000;
        presence.Q.value = 0.9;
        presence.gain.value = (settings.clarity / 100) * 5;
        node.connect(presence);
        node = presence;
      }
      return node;
    });
  }

  // Keep exact length (resampling can be off by a sample or two)
  if (work.length !== input.length) {
    const fixed = new AudioBuffer({length: input.length, numberOfChannels: work.numberOfChannels, sampleRate: originalRate});
    for (let c = 0; c < work.numberOfChannels; c++) {
      fixed.copyToChannel(work.getChannelData(c).subarray(0, input.length), c);
    }
    work = fixed;
  }
  onProgress(1);
  return work;
}

/**
 * Integrated loudness (ITU-R BS.1770): K-weighting, 400 ms blocks with 75 %
 * overlap, absolute gate at -70 LUFS and relative gate at -10 LU.
 */
export async function measureLoudness(buffer: AudioBuffer): Promise<number> {
  const weighted = await renderOffline(buffer, buffer.sampleRate, (ctx, src) => {
    const shelf = ctx.createBiquadFilter();
    shelf.type = 'highshelf';
    shelf.frequency.value = 1681;
    shelf.gain.value = 4;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 38;
    hp.Q.value = 0.5;
    src.connect(shelf);
    shelf.connect(hp);
    return hp;
  });

  const rate = weighted.sampleRate;
  const block = Math.round(0.4 * rate);
  const step = Math.round(0.1 * rate);
  const channels = Array.from({length: weighted.numberOfChannels}, (_, c) => weighted.getChannelData(c));
  const blockPowers: number[] = [];

  for (let start = 0; start + block <= weighted.length; start += step) {
    let sum = 0;
    for (const data of channels) {
      let ms = 0;
      for (let i = start; i < start + block; i++) ms += data[i] * data[i];
      sum += ms / block;
    }
    blockPowers.push(sum);
  }
  if (blockPowers.length === 0) {
    // Shorter than one block: use the whole clip
    let sum = 0;
    for (const data of channels) {
      let ms = 0;
      for (let i = 0; i < data.length; i++) ms += data[i] * data[i];
      sum += ms / Math.max(1, data.length);
    }
    blockPowers.push(sum);
  }

  const toLufs = (p: number) => -0.691 + 10 * Math.log10(Math.max(p, 1e-12));
  const absGated = blockPowers.filter((p) => toLufs(p) > -70);
  if (absGated.length === 0) return -70;
  const absMean = absGated.reduce((a, b) => a + b, 0) / absGated.length;
  const relGate = toLufs(absMean) - 10;
  const relGated = absGated.filter((p) => toLufs(p) > relGate);
  const mean = relGated.reduce((a, b) => a + b, 0) / Math.max(1, relGated.length);
  return toLufs(mean);
}

/** Gain to the loudness target without letting peaks pass -1 dBFS. */
export async function applyNormalize(input: AudioBuffer, settings: NormalizeSettings): Promise<AudioBuffer> {
  if (!settings.enabled) return input;
  const lufs = await measureLoudness(input);
  if (lufs <= -69) return input; // silence
  let gain = Math.pow(10, (settings.target - lufs) / 20);

  let peak = 0;
  for (let c = 0; c < input.numberOfChannels; c++) {
    const data = input.getChannelData(c);
    for (let i = 0; i < data.length; i++) {
      const v = Math.abs(data[i]);
      if (v > peak) peak = v;
    }
  }
  const ceiling = Math.pow(10, -1 / 20);
  if (peak * gain > ceiling) gain = ceiling / Math.max(peak, 1e-9);

  const out = copyBuffer(input);
  for (let c = 0; c < out.numberOfChannels; c++) {
    const data = out.getChannelData(c);
    for (let i = 0; i < data.length; i++) data[i] *= gain;
  }
  return out;
}
