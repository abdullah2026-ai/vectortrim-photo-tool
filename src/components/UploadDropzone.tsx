import {ClipboardPaste, FileCode2, Sparkles, Upload} from 'lucide-react';
import React from 'react';
import type {WorkspaceTab} from '../types/editor';
import {SECONDARY_BUTTON} from './buttonStyles';
import {FileDropzone, IMAGE_ACCEPT} from './FilePicker';

interface UploadDropzoneProps {
  activeTab: WorkspaceTab;
  isLoading: boolean;
  onFileSelected: (file: File) => void;
  onLoadSampleSvg: () => void;
}

export const UploadDropzone: React.FC<UploadDropzoneProps> = ({
  activeTab,
  isLoading,
  onFileSelected,
  onLoadSampleSvg,
}) => {
  const isSvgTab = activeTab === 'svg-cropper';

  return (
    <FileDropzone
      icon={isSvgTab ? FileCode2 : Upload}
      title={isSvgTab ? 'Drop an SVG or image to crop' : 'Drop a JPG, PNG, WebP, or SVG to convert'}
      description={
        isSvgTab
          ? 'Lossless vector viewBox cropping keeps shapes, gradients, filters, masks, and clip paths intact—processed 100% locally in your browser.'
          : 'Crop, resize, compress, and convert to PNG, JPG, WebP, or ICO with transparent or custom backgrounds—nothing leaves your device.'
      }
      accept={IMAGE_ACCEPT}
      label={isLoading ? 'Loading file...' : 'Choose File'}
      inputLabel="Upload SVG or image file"
      camera={!isSvgTab}
      disabled={isLoading}
      onFiles={([file]) => onFileSelected(file)}
      hint={
        <>
          <span>SVG, PNG, JPG, JPEG, WebP</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <ClipboardPaste className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            Paste from clipboard (Ctrl/Cmd + V)
          </span>
          <span aria-hidden="true">·</span>
          <span>Works offline</span>
        </>
      }
    >
      <button type="button" disabled={isLoading} onClick={onLoadSampleSvg} className={SECONDARY_BUTTON}>
        <Sparkles className="h-4 w-4 text-indigo-600" aria-hidden="true" />
        <span>Load Sample SVG</span>
      </button>
    </FileDropzone>
  );
};
