/** Largest video any tool opens; only the parts in use are read into memory */
export const MAX_VIDEO_MB = 500;

const VIDEO_EXTENSIONS = /^(mp4|m4v|mov|mkv|webm|3gp)$/i;

export function isVideoFile(mime: string, extension: string): boolean {
  return mime.startsWith('video/') || VIDEO_EXTENSIONS.test(extension);
}

/**
 * Copies only the audio track out of a video, on the device. The file is read in small
 * pieces, so a video of several hundred MB never has to fit in memory.
 * `checkDuration` runs first and may throw to refuse a video that is too long.
 */
export async function extractAudioTrack(
  file: File,
  checkDuration: (seconds: number) => void,
): Promise<ArrayBuffer | null> {
  const {ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output} = await import('mediabunny');
  const input = new Input({source: new BlobSource(file), formats: ALL_FORMATS});
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) return null;
    checkDuration(await track.computeDuration());

    const target = new BufferTarget();
    const conversion = await Conversion.init({
      input,
      output: new Output({format: new Mp4OutputFormat(), target}),
      tracks: 'primary',
      video: {discard: true},
      showWarnings: false,
    });
    await conversion.execute();
    return target.buffer;
  } finally {
    input.dispose();
  }
}
