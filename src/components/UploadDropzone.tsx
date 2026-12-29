import {ClipboardPaste, Crop, FileImage, Sparkles} from 'lucide-react';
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
      icon={isSvgTab ? Crop : FileImage}
      title={isSvgTab ? 'Drop an SVG or image to crop' : 'Drop a photo to convert'}
      description={
        isSvgTab ? 'Keep only the part you need. An SVG stays sharp at any size.' : 'Crop it, make it smaller, or save it as JPG, PNG, WebP or ICO.'
      }
      accept={IMAGE_ACCEPT}
      label={isLoading ? 'Loading file...' : 'Choose File'}
      inputLabel="Upload SVG or image file"
      camera={!isSvgTab}
      disabled={isLoading}
      onFiles={([file]) => onFileSelected(file)}
      hint={
        <>
          <span>JPG, PNG, WebP, SVG · works offline</span>
          {/* Phones have no Ctrl + V */}
          <span className="inline-flex items-center gap-1 pointer-coarse:hidden">
            <span aria-hidden="true">·</span>
            <ClipboardPaste className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            Ctrl + V to paste
          </span>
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
