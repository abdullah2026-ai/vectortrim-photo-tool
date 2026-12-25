export type VideoSize = 'original' | '1080' | '720' | '480';
export type VideoQuality = 'high' | 'medium' | 'low';

export interface VideoExportSettings {
  start: number;
  end: number;
  size: VideoSize;
  quality: VideoQuality;
  mute: boolean;
}

/** Cuts and re-encodes a video on the device. Returns an MP4. */
export async function exportVideo(
  file: File,
  {start, end, size, quality, mute}: VideoExportSettings,
  onProgress: (progress: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  const {ALL_FORMATS, BlobSource, BufferTarget, canEncodeVideo, Conversion, Input, Mp4OutputFormat, Output, Quality} =
    await import('mediabunny');
  const input = new Input({source: new BlobSource(file), formats: ALL_FORMATS});
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error('That file has no video in it.');
    const [width, height] = await Promise.all([track.getDisplayWidth(), track.getDisplayHeight()]);
    // "720p" is the short side, so a tall Reel becomes 720 wide. Never enlarge.
    const shortSide = Math.min(width, height);
    const scale = size === 'original' ? 1 : Math.min(1, Number(size) / shortSide);
    const even = (value: number) => Math.max(2, Math.round((value * scale) / 2) * 2);
    const output = {width: even(width), height: even(height)};
    // Same picture, only cut: copy it when the cut allows, which is fast and loses nothing
    const keepPicture = scale === 1 && quality === 'high';

    if (!keepPicture && !(await canEncodeVideo('avc', output))) {
      throw new Error('This browser cannot make MP4 videos. Try an up-to-date Chrome, Edge or Safari.');
    }

    const target = new BufferTarget();
    const conversion = await Conversion.init({
      input,
      output: new Output({format: new Mp4OutputFormat(), target}),
      tracks: 'primary',
      trim: {start, end},
      copy: {boundaryTolerance: 0.05},
      video: keepPicture ? {} : {...output, fit: 'fill', codec: 'avc', quality: new Quality(quality), forceTranscode: true},
      audio: mute ? {discard: true} : {},
      showWarnings: false,
    });
    if (!conversion.isValid || !conversion.utilizedTracks.some((used) => used.type === 'video')) {
      throw new Error('This browser cannot convert that video.');
    }
    conversion.onProgress = onProgress;
    signal.addEventListener('abort', () => void conversion.cancel(), {once: true});
    await conversion.execute();
    if (!target.buffer) throw new Error('The video could not be created.');
    return new Blob([target.buffer], {type: 'video/mp4'});
  } finally {
    input.dispose();
  }
}
