import {Camera, ClipboardPaste, FileCode2, Sparkles, Upload} from 'lucide-react';
import React, {useRef, useState} from 'react';
import type {WorkspaceTab} from '../types/editor';
import {PRIMARY_BUTTON, SECONDARY_BUTTON} from './buttonStyles';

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
  const inputRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const acceptAttr =
    activeTab === 'svg-cropper'
      ? '.svg,image/svg+xml,.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp'
      : '.png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml';

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    // Reset input so selecting the same filename again still triggers onChange
    e.target.value = '';
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setIsDragOver(false);
      }}
      onDrop={handleDrop}
      className={`relative flex min-h-[340px] sm:min-h-[440px] lg:min-h-[520px] flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 sm:p-10 text-center transition-colors ${
        isDragOver
          ? 'border-indigo-500 bg-indigo-50/70'
          : 'border-slate-300 bg-white hover:border-slate-400'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={acceptAttr}
        onChange={handleFileChange}
        className="sr-only"
        aria-label="Upload SVG or image file"
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
        {activeTab === 'svg-cropper' ? (
          <FileCode2 className="h-7 w-7" aria-hidden="true" />
        ) : (
          <Upload className="h-7 w-7" aria-hidden="true" />
        )}
      </div>

      <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 text-balance">
        {activeTab === 'svg-cropper'
          ? 'Drop an SVG or image to crop'
          : 'Drop a JPG, PNG, WebP, or SVG to convert'}
      </h1>

      <p className="mt-2 max-w-md text-sm text-slate-600 leading-relaxed">
        {activeTab === 'svg-cropper'
          ? 'Lossless vector viewBox cropping keeps shapes, gradients, filters, masks, and clip paths intact—processed 100% locally in your browser.'
          : 'Crop, resize, compress, and convert to PNG, JPG, WebP, or ICO with transparent or custom backgrounds—nothing leaves your device.'}
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          disabled={isLoading}
          onClick={() => inputRef.current?.click()}
          className={PRIMARY_BUTTON}
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span>{isLoading ? 'Loading file...' : 'Choose File'}</span>
        </button>

        {/* Phones and tablets only: `capture` is ignored on desktop */}
        {activeTab === 'converter' && (
          <button
            type="button"
            disabled={isLoading}
            onClick={() => cameraRef.current?.click()}
            className={`${SECONDARY_BUTTON} pointer-fine:hidden`}
          >
            <Camera className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <span>Take Photo</span>
          </button>
        )}

        <button
          type="button"
          disabled={isLoading}
          onClick={onLoadSampleSvg}
          className={SECONDARY_BUTTON}
        >
          <Sparkles className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <span>Load Sample SVG</span>
        </button>
      </div>

      {/* Quiet unboxed metadata line */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-slate-500">
        <span>SVG, PNG, JPG, JPEG, WebP</span>
        <span aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1">
          <ClipboardPaste className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          Paste from clipboard (Ctrl/Cmd + V)
        </span>
        <span aria-hidden="true">·</span>
        <span>Works offline</span>
      </div>
    </div>
  );
};
