/**
 * Native binary ICO encoder (PNG-in-ICO format per Windows Vista+ / modern browser spec).
 * Encodes one or more PNG buffers into a valid image/x-icon Blob with zero external dependencies.
 */
export interface IcoFrame {
  width: number;
  height: number;
  pngBytes: Uint8Array;
}

export function buildIcoBlob(frames: IcoFrame[]): Blob {
  if (frames.length === 0) {
    throw new Error('Cannot build ICO without at least one image frame.');
  }

  const count = frames.length;
  const headerSize = 6;
  const dirEntrySize = 16;
  const totalDirSize = headerSize + count * dirEntrySize;
  const totalPngBytes = frames.reduce((sum, f) => sum + f.pngBytes.byteLength, 0);

  const output = new Uint8Array(totalDirSize + totalPngBytes);
  const view = new DataView(output.buffer);

  // ICONDIR header
  view.setUint16(0, 0, true); // Reserved
  view.setUint16(2, 1, true); // Type: 1 = ICO
  view.setUint16(4, count, true); // Count

  let dataOffset = totalDirSize;

  for (let i = 0; i < count; i++) {
    const frame = frames[i];
    const entryOffset = headerSize + i * dirEntrySize;
    const w = Math.max(1, Math.min(256, Math.round(frame.width)));
    const h = Math.max(1, Math.min(256, Math.round(frame.height)));

    // Width/height 0 represents 256px in ICO header
    output[entryOffset] = w >= 256 ? 0 : w;
    output[entryOffset + 1] = h >= 256 ? 0 : h;
    output[entryOffset + 2] = 0; // Color palette
    output[entryOffset + 3] = 0; // Reserved
    view.setUint16(entryOffset + 4, 1, true); // Color planes
    view.setUint16(entryOffset + 6, 32, true); // Bits per pixel
    view.setUint32(entryOffset + 8, frame.pngBytes.byteLength, true); // Image data size
    view.setUint32(entryOffset + 12, dataOffset, true); // Offset from start of file

    output.set(frame.pngBytes, dataOffset);
    dataOffset += frame.pngBytes.byteLength;
  }

  return new Blob([output], {type: 'image/x-icon'});
}
