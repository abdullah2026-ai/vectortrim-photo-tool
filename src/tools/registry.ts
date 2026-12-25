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
  WandSparkles,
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

export interface ToolDef {
  id: WorkspaceTab;
  label: string;
  description: string;
  icon: LucideIcon;
  color: string;
  needsInternet?: boolean;
  /** Loaded when the tool is first opened. The two image tabs live in App itself. */
  component?: ComponentType<ToolProps>;
}

/** Every tool, in the order of the All Tools page. The first five are pinned in the header. */
export const TOOLS: ToolDef[] = [
  {id: 'converter', label: 'JPG / PNG Converter', description: 'Crop, resize, compress and convert images', icon: FileImage, color: '#6366f1'},
  {id: 'svg-cropper', label: 'SVG Cropper', description: 'Crop SVG files and keep them as vectors', icon: Crop, color: '#0ea5e9'},
  {id: 'audio', label: 'Audio Trimmer', description: 'Cut, join and clean audio, or take it from a video', icon: AudioLines, color: '#10b981', component: lazy(() => import('../audio/AudioStudio'))},
  {id: 'scanner', label: 'Document Scanner', description: 'Turn a photo of a paper into a clean PDF', icon: ScanLine, color: '#4d7c0f', component: lazy(() => import('./ScannerTool'))},
  {id: 'downloader', label: 'Video Downloader', description: 'Opens an outside downloader site', icon: Link2, color: '#d97706', needsInternet: true, component: lazy(() => import('../downloader/DownloaderPanel'))},
  {id: 'video', label: 'Video Trimmer', description: 'Cut a video, make it smaller or mute it', icon: Clapperboard, color: '#f43f5e', component: lazy(() => import('./VideoTool'))},
  {id: 'join-photos', label: 'Join Photos', description: 'Half of each photo, or two whole photos in one', icon: SquareSplitHorizontal, color: '#db2777', component: lazy(() => import('./JoinPhotosTool'))},
  {id: 'recorder', label: 'Voice Recorder', description: 'Record your voice, then trim or share it', icon: Mic, color: '#ef4444', component: lazy(() => import('./RecorderTool'))},
  {id: 'watermark', label: 'Watermark', description: 'Put your name or logo on a photo', icon: Stamp, color: '#8b5cf6', component: lazy(() => import('./WatermarkTool'))},
  {id: 'pdf', label: 'Image to PDF', description: 'Turn photos or paper pages into one PDF', icon: FileText, color: '#f97316', component: lazy(() => import('./PdfTool'))},
  {id: 'batch', label: 'Batch Images', description: 'Shrink or convert many photos at once', icon: Images, color: '#14b8a6', component: lazy(() => import('./BatchTool'))},
  {id: 'qr', label: 'QR Code', description: 'Make a QR code for a link, text or Wi-Fi', icon: QrCode, color: '#64748b', component: lazy(() => import('./QrTool'))},
  {id: 'audio-text', label: 'Audio to Text', description: 'Turn a voice note or video into text with AI', icon: Captions, color: '#0891b2', needsInternet: true, component: lazy(() => import('./AudioTextTool'))},
  {id: 'image-text', label: 'Image to Text', description: 'Copy or translate the text in a photo with AI', icon: ScanText, color: '#a21caf', needsInternet: true, component: lazy(() => import('./ImageTextTool'))},
  {id: 'captions', label: 'Caption Maker', description: 'Six captions that fit the mood of your photo', icon: MessageSquareQuote, color: '#2563eb', needsInternet: true, component: lazy(() => import('./CaptionTool'))},
  {id: 'photo-studio', label: 'AI Photo Studio', description: 'Change the face, outfit or background of a model photo', icon: WandSparkles, color: '#7c3aed', needsInternet: true, component: lazy(() => import('./PhotoStudioTool'))},
  {id: 'ai-settings', label: 'AI Settings', description: 'Add your Gemini or Groq key and see what you used', icon: KeyRound, color: '#a16207', needsInternet: true, component: lazy(() => import('./AiSettingsTool'))},
];

export const PINNED_COUNT = 5;
