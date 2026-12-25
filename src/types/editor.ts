export type WorkspaceTab =
  | 'converter'
  | 'svg-cropper'
  | 'audio'
  | 'video'
  | 'recorder'
  | 'watermark'
  | 'pdf'
  | 'batch'
  | 'qr'
  | 'downloader'
  | 'audio-text'
  | 'image-text'
  | 'captions'
  | 'ai-settings'
  | 'scanner'
  | 'join-photos';

/** What the app shows: one tool, or the All Tools page */
export type AppView = WorkspaceTab | 'tools';

export type ExportFormat = 'svg' | 'png' | 'jpg' | 'webp' | 'ico';

export type AspectRatioPreset =
  | 'free'
  | '1:1'
  | '16:9'
  | '4:3'
  | '3:2'
  | '9:16'
  | 'custom';

export type SizeMode = 'original' | 'percentage' | '2x' | 'icon' | 'custom';

export type RotationDegrees = 0 | 90 | 180 | 270;

export interface CropRect {
  /** Normalized or pixel coordinates in the rotated display space [0..rotatedWidth] */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CropHistorySnapshot {
  crop: CropRect;
  rotation: RotationDegrees;
  /** The image is mirrored left to right first, and then rotated */
  flipped: boolean;
}

export interface LoadedImageAsset {
  id: string;
  originalName: string;
  baseName: string;
  mimeType: string;
  isSvg: boolean;
  fileSize: number;
  naturalWidth: number;
  naturalHeight: number;
  /** Managed Object URL used strictly for <img> preview rendering */
  previewUrl: string;
  /** Original binary file blob (for raster Worker processing) */
  rawBlob: Blob;
  /** Sanitized SVG XML markup (present only when isSvg === true) */
  sanitizedSvg: string | null;
}

export interface SharedSizeSettings {
  mode: SizeMode;
  percentage: number;
  iconSize: number;
  customWidth: number;
  customHeight: number;
  lockAspectRatio: boolean;
}

export interface ExportSettings {
  format: ExportFormat;
  quality: number; // 1..100 for JPG/WebP
  svgOptimize: boolean;
  transparentBackground: boolean;
  jpgBackgroundColor: string;
  filename: string;
}

export interface AspectRatioConfig {
  preset: AspectRatioPreset;
  customW: number;
  customH: number;
}

export interface OutputEstimate {
  width: number;
  height: number;
  byteSize: number | null;
  blob: Blob | null;
  blobUrl: string | null;
  isEstimating: boolean;
  error: string | null;
  isTrueVector: boolean;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export type ShowToast = (type: ToastMessage['type'], message: string) => void;
