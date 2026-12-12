/// <reference lib="webworker" />
// Runs RNNoise off the main thread so the UI stays smooth while cleaning long recordings.
import createRNNWasmModule from '@jitsi/rnnoise-wasm/dist/rnnoise.js';
import wasmUrl from '@jitsi/rnnoise-wasm/dist/rnnoise.wasm?url';

interface RnnoiseModule {
  HEAPF32: Float32Array;
  _malloc(bytes: number): number;
  _free(ptr: number): void;
  _rnnoise_create(model: number): number;
  _rnnoise_destroy(state: number): void;
  _rnnoise_process_frame(state: number, out: number, input: number): number;
}

export interface DenoiseRequest {
  /** 48 kHz channel data; each array is transferred and returned cleaned */
  channels: Float32Array[];
  /** How much of the original signal stays mixed in (0 = fully cleaned) */
  dryGain: number;
}

export type DenoiseResponse =
  | {type: 'progress'; value: number}
  | {type: 'done'; channels: Float32Array[]}
  | {type: 'error'; message: string};

const FRAME = 480;
/** RNNoise output lags its input by one frame; shift it back so dry/wet blending stays phase-aligned */
const LATENCY = FRAME;
const INT16 = 32768;

let modulePromise: Promise<RnnoiseModule> | null = null;

function loadModule(): Promise<RnnoiseModule> {
  if (!modulePromise) {
    modulePromise = (createRNNWasmModule as (opts: object) => Promise<RnnoiseModule>)({
      locateFile: () => wasmUrl,
    });
  }
  return modulePromise;
}

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = async (event: MessageEvent<DenoiseRequest>) => {
  const {channels, dryGain} = event.data;
  try {
    const mod = await loadModule();
    const inPtr = mod._malloc(FRAME * 4);
    const outPtr = mod._malloc(FRAME * 4);
    const totalFrames = channels.reduce((n, ch) => n + Math.ceil((ch.length + LATENCY) / FRAME), 0);
    let doneFrames = 0;
    let lastReported = 0;

    const results = channels.map((dry) => {
      const state = mod._rnnoise_create(0);
      // Pad by one frame so the delayed tail is not lost
      const padded = new Float32Array(Math.ceil((dry.length + LATENCY) / FRAME) * FRAME);
      padded.set(dry);
      const wet = new Float32Array(padded.length);

      for (let pos = 0; pos < padded.length; pos += FRAME) {
        const heapIn = inPtr >> 2;
        const heapOut = outPtr >> 2;
        for (let i = 0; i < FRAME; i++) mod.HEAPF32[heapIn + i] = padded[pos + i] * INT16;
        mod._rnnoise_process_frame(state, outPtr, inPtr);
        for (let i = 0; i < FRAME; i++) wet[pos + i] = mod.HEAPF32[heapOut + i] / INT16;

        doneFrames++;
        const progress = doneFrames / totalFrames;
        if (progress - lastReported >= 0.02) {
          lastReported = progress;
          ctx.postMessage({type: 'progress', value: progress} satisfies DenoiseResponse);
        }
      }
      mod._rnnoise_destroy(state);

      const out = new Float32Array(dry.length);
      for (let i = 0; i < dry.length; i++) {
        out[i] = dry[i] * dryGain + wet[i + LATENCY] * (1 - dryGain);
      }
      return out;
    });

    mod._free(inPtr);
    mod._free(outPtr);
    ctx.postMessage(
      {type: 'done', channels: results} satisfies DenoiseResponse,
      results.map((r) => r.buffer),
    );
  } catch (err) {
    ctx.postMessage({
      type: 'error',
      message: err instanceof Error ? err.message : 'Noise cancellation failed.',
    } satisfies DenoiseResponse);
  }
};
