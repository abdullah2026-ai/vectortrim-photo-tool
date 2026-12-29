import {
  AudioLines,
  Captions,
  Clapperboard,
  Crop,
  FileImage,
  FileText,
  Images,
  KeyRound,
  Link2,
  type LucideIcon,
  MessageSquareQuote,
  Mic,
  QrCode,
  ScanLine,
  ScanText,
  SquareSplitHorizontal,
  Stamp,
} from 'lucide-react';
import {type ComponentType, lazy} from 'react';
import type {ShowToast, WorkspaceTab} from '../types/editor';

export interface ToolProps {
  /** False while another tool is shown: pause playback and ignore shortcuts */
  active: boolean;
  onToast: ShowToast;
  /** Sends a file to the Audio Trimmer and opens it */
  onOpenInAudio: (file: File) => void;
  /** File sent by another tool; only the Audio Trimmer reads it */
  incomingAudio: File | null;
}

export type ToolGroup = 'photo' | 'media' | 'document' | 'ai';

export const TOOL_GROUPS: ReadonlyArray<{id: ToolGroup; label: string}> = [
  {id: 'photo', label: 'Photos'},
  {id: 'media', label: 'Audio and video'},
  {id: 'document', label: 'Documents and QR'},
  {id: 'ai', label: 'AI'},
];

export interface ToolDef {
  id: WorkspaceTab;
  label: string;
  description: string;
  icon: LucideIcon;
  color: string;
  /** Heading it stands under on the All Tools page */
  group: ToolGroup;
  needsInternet?: boolean;
  usesAi?: boolean;
  /** Loaded when the tool is first opened. The two image tabs live in App itself. */
  component?: ComponentType<ToolProps>;
}

/** Every tool. The All Tools page keeps this order inside each group. The first five are pinned in the header. */
export const TOOLS: ToolDef[] = [
  {id: 'converter', label: 'JPG / PNG Converter', description: 'Crop, resize, compress and convert images', icon: FileImage, color: '#6366f1', group: 'photo'},
  {id: 'svg-cropper', label: 'SVG Cropper', description: 'Crop SVG files and keep them as vectors', icon: Crop, color: '#0ea5e9', group: 'photo'},
  {id: 'audio', label: 'Audio Trimmer', description: 'Cut, join and clean audio or video sound', icon: AudioLines, color: '#10b981', group: 'media', component: lazy(() => import('../audio/AudioStudio'))},
  {id: 'scanner', label: 'Document Scanner', description: 'Turn a photo of a paper into a clean PDF', icon: ScanLine, color: '#4d7c0f', group: 'document', component: lazy(() => import('./ScannerTool'))},
  {id: 'downloader', label: 'Video Downloader', description: 'Opens an outside downloader site', icon: Link2, color: '#d97706', group: 'media', needsInternet: true, component: lazy(() => import('../downloader/DownloaderPanel'))},
  {id: 'video', label: 'Video Trimmer', description: 'Cut a video, make it smaller or mute it', icon: Clapperboard, color: '#f43f5e', group: 'media', component: lazy(() => import('./VideoTool'))},
  {id: 'join-photos', label: 'Join Photos', description: 'Join two photos, or half of each', icon: SquareSplitHorizontal, color: '#db2777', group: 'photo', component: lazy(() => import('./JoinPhotosTool'))},
  {id: 'recorder', label: 'Voice Recorder', description: 'Record your voice, then trim or share it', icon: Mic, color: '#ef4444', group: 'media', component: lazy(() => import('./RecorderTool'))},
  {id: 'watermark', label: 'Watermark', description: 'Put your name or logo on a photo', icon: Stamp, color: '#8b5cf6', group: 'photo', component: lazy(() => import('./WatermarkTool'))},
  {id: 'pdf', label: 'Image to PDF', description: 'Turn photos or paper pages into one PDF', icon: FileText, color: '#f97316', group: 'document', component: lazy(() => import('./PdfTool'))},
  {id: 'batch', label: 'Batch Images', description: 'Shrink or convert many photos at once', icon: Images, color: '#14b8a6', group: 'photo', component: lazy(() => import('./BatchTool'))},
  {id: 'qr', label: 'QR Code', description: 'Make or scan a QR code', icon: QrCode, color: '#64748b', group: 'document', component: lazy(() => import('./QrTool'))},
  {id: 'audio-text', label: 'Audio to Text', description: 'Turn a voice note or video into text with AI', icon: Captions, color: '#0891b2', group: 'ai', needsInternet: true, usesAi: true, component: lazy(() => import('./AudioTextTool'))},
  {id: 'image-text', label: 'Image to Text', description: 'Copy or translate the text in a photo with AI', icon: ScanText, color: '#a21caf', group: 'ai', needsInternet: true, usesAi: true, component: lazy(() => import('./ImageTextTool'))},
  {id: 'captions', label: 'Caption Maker', description: 'Six captions that fit the mood of your photo', icon: MessageSquareQuote, color: '#2563eb', group: 'ai', needsInternet: true, usesAi: true, component: lazy(() => import('./CaptionTool'))},
  {id: 'ai-settings', label: 'AI Settings', description: 'Add your key and see your use', icon: KeyRound, color: '#a16207', group: 'ai', needsInternet: true, usesAi: true, component: lazy(() => import('./AiSettingsTool'))},
];

export const PINNED_COUNT = 5;
