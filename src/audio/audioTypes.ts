export type AudioFormat = 'mp3' | 'wav' | 'm4a' | 'ogg';

export type TrimMode = 'extract' | 'delete';

export type ChannelMode = 'stereo' | 'mono';

export interface LoadedAudio {
  originalName: string;
  baseName: string;
  extension: string;
  fileSize: number;
  buffer: AudioBuffer;
  duration: number;
  /** Format matching the source file, used as the default export format */
  suggestedFormat: AudioFormat;
}

export interface AudioEditSettings {
  mode: TrimMode;
  /** Selection start in seconds of the original file */
  start: number;
  /** Selection end in seconds of the original file */
  end: number;
  fadeIn: boolean;
  fadeInSeconds: number;
  fadeOut: boolean;
  fadeOutSeconds: number;
}

export interface AudioExportSettings {
  format: AudioFormat;
  /** kbps for lossy formats */
  bitrate: number;
  /** 16 or 24 for WAV */
  wavBitDepth: 16 | 24;
  channels: ChannelMode;
  filename: string;
}

export interface AudioFormatInfo {
  id: AudioFormat;
  label: string;
  extension: string;
  lossy: boolean;
  bitrates: number[];
  defaultBitrate: number;
}

export const AUDIO_FORMATS: AudioFormatInfo[] = [
  {id: 'mp3', label: 'MP3', extension: 'mp3', lossy: true, bitrates: [128, 192, 256, 320], defaultBitrate: 320},
  {id: 'wav', label: 'WAV', extension: 'wav', lossy: false, bitrates: [], defaultBitrate: 0},
  {id: 'm4a', label: 'M4A', extension: 'm4a', lossy: true, bitrates: [128, 160, 192], defaultBitrate: 192},
  {id: 'ogg', label: 'OGG', extension: 'ogg', lossy: true, bitrates: [64, 96, 128, 192], defaultBitrate: 128},
];

export function getAudioFormatInfo(format: AudioFormat): AudioFormatInfo {
  return AUDIO_FORMATS.find((f) => f.id === format) ?? AUDIO_FORMATS[0];
}
