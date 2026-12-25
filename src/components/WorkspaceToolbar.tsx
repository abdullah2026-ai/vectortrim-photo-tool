import {
  FlipHorizontal2,
  FlipVertical2,
  Maximize2,
  Redo2,
  RotateCcw,
  RotateCw,
  Trash2,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import React, {useRef} from 'react';

interface WorkspaceToolbarProps {
  canUndo: boolean;
  canRedo: boolean;
  zoom: number;
  onUndo: () => void;
  onRedo: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomFit: () => void;
  onRotateCCW: () => void;
  onRotateCW: () => void;
  onFlip: (direction: 'horizontal' | 'vertical') => void;
  onResetCrop: () => void;
  onReplaceFile: (file: File) => void;
  onClearFile: () => void;
}

export const WorkspaceToolbar: React.FC<WorkspaceToolbarProps> = ({
  canUndo,
  canRedo,
  zoom,
  onUndo,
  onRedo,
  onZoomIn,
  onZoomOut,
  onZoomFit,
  onRotateCCW,
  onRotateCW,
  onFlip,
  onResetCrop,
  onReplaceFile,
  onClearFile,
}) => {
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const btnBase =
    'inline-flex h-9 min-w-[36px] items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600';

  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-white px-3 py-2 sm:justify-between sm:gap-2 sm:px-4">
      {/* On phones these buttons share their last row with Replace and Clear */}
      <div className="contents sm:flex sm:flex-wrap sm:items-center sm:gap-1">
        {/* Undo / Redo */}
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          className={btnBase}
          title="Undo (Ctrl/Cmd + Z)"
          aria-label="Undo crop change"
        >
          <Undo2 className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          className={btnBase}
          title="Redo (Ctrl/Cmd + Shift + Z)"
          aria-label="Redo crop change"
        >
          <Redo2 className="h-4 w-4" aria-hidden="true" />
        </button>

        <span className="mx-1 h-5 w-px bg-slate-200" aria-hidden="true" />

        {/* Zoom Controls */}
        <button
          type="button"
          onClick={onZoomOut}
          disabled={zoom <= 0.25}
          className={btnBase}
          title="Zoom out"
          aria-label="Zoom out"
        >
          <ZoomOut className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onZoomFit}
          className="inline-flex h-9 min-w-[52px] items-center justify-center rounded-md px-2 font-mono text-xs tabular-nums font-medium text-slate-700 hover:bg-slate-100 transition-colors"
          title="Reset zoom to fit"
          aria-label={`Current zoom ${Math.round(zoom * 100)} percent, click to reset`}
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={onZoomIn}
          disabled={zoom >= 4}
          className={btnBase}
          title="Zoom in"
          aria-label="Zoom in"
        >
          <ZoomIn className="h-4 w-4" aria-hidden="true" />
        </button>

        <span className="mx-1 h-5 w-px bg-slate-200" aria-hidden="true" />

        {/* Rotate 90 degrees */}
        <button
          type="button"
          onClick={onRotateCCW}
          className={btnBase}
          title="Rotate 90° counter-clockwise"
          aria-label="Rotate 90 degrees counter-clockwise"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onRotateCW}
          className={btnBase}
          title="Rotate 90° clockwise"
          aria-label="Rotate 90 degrees clockwise"
        >
          <RotateCw className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* Mirror */}
        <button type="button" onClick={() => onFlip('horizontal')} className={btnBase} title="Flip left to right" aria-label="Flip left to right">
          <FlipHorizontal2 className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => onFlip('vertical')} className={btnBase} title="Flip upside down" aria-label="Flip upside down">
          <FlipVertical2 className="h-4 w-4" aria-hidden="true" />
        </button>

        <span className="mx-1 hidden sm:inline-block h-5 w-px bg-slate-200" aria-hidden="true" />

        {/* Reset Crop */}
        <button
          type="button"
          onClick={onResetCrop}
          className={btnBase}
          title="Reset crop to full image"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Reset Crop</span>
        </button>
      </div>

      {/* Replace & Clear File Actions */}
      <div className="ml-auto flex items-center gap-1.5">
        <input
          ref={replaceInputRef}
          type="file"
          accept=".svg,.png,.jpg,.jpeg,.webp,image/svg+xml,image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onReplaceFile(file);
            e.target.value = '';
          }}
          className="sr-only"
          aria-label="Replace image file"
        />
        <button
          type="button"
          onClick={() => replaceInputRef.current?.click()}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600"
        >
          <Upload className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
          <span>Replace</span>
        </button>
        <button
          type="button"
          onClick={onClearFile}
          title="Clear current image"
          aria-label="Clear current image"
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-red-600"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Clear</span>
        </button>
      </div>
    </div>
  );
};
