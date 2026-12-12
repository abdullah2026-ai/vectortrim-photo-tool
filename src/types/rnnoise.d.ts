declare module '@jitsi/rnnoise-wasm/dist/rnnoise.js' {
  const createRNNWasmModule: (options?: object) => Promise<unknown>;
  export default createRNNWasmModule;
}
