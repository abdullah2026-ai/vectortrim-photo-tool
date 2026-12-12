import {Download, X} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import type {ExportFormat, LoadedImageAsset, OutputEstimate} from '../types/editor';
import {formatBytes, getExtensionForFormat, sanitizeFilename} from '../utils/formatters';

interface PreviewModalProps {
  open: boolean;
  asset: LoadedImageAsset;
  estimate: OutputEstimate;
  format: ExportFormat;
  filename: string;
  onClose: () => void;
  onDownload: () => void;
}

type BackdropMode = 'checker' | 'light' | 'dark';

export const PreviewModal: React.FC<PreviewModalProps> = ({
  open,
  asset,
  estimate,
  format,
  filename,
  onClose,
  onDownload,
}) => {
  const [backdrop, setBackdrop] = useState<BackdropMode>('checker');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !estimate.blobUrl) return null;

  const ext = getExtensionForFormat(format);
  const finalName = `${sanitizeFilename(filename)}.${ext}`;
  const sizeDelta =
    estimate.byteSize != null && asset.fileSize > 0
      ? Math.round(((estimate.byteSize - asset.fileSize) / asset.fileSize) * 100)
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-6 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="output-preview-heading"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <h2
              id="output-preview-heading"
              className="font-display text-base font-bold text-slate-900 truncate"
            >
              Output Preview
            </h2>
            <p className="font-mono text-xs text-slate-500 truncate">{finalName}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:inline-flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 text-xs">
              {(['checker', 'light', 'dark'] as BackdropMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setBackdrop(mode)}
                  className={`rounded-md px-2.5 py-1 capitalize font-medium transition-colors ${
                    backdrop === mode
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close output preview"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Preview Stage */}
        <div
          className={`flex flex-1 min-h-[260px] items-center justify-center overflow-auto p-6 ${
            backdrop === 'checker'
              ? 'checkerboard-stage'
              : backdrop === 'light'
                ? 'bg-[#ffffff]'
                : 'bg-[#0f172a]'
          }`}
        >
          <img
            src={estimate.blobUrl}
            alt={`Processed preview of ${finalName}`}
            referrerPolicy="no-referrer"
            className="max-h-[55vh] max-w-full object-contain shadow-sm ring-1 ring-slate-900/10"
          />
        </div>

        {/* Modal Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3.5 sm:px-5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 font-mono tabular-nums">
            <span className="font-semibold text-slate-900">
              {estimate.width} × {estimate.height} px
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>{formatBytes(estimate.byteSize)}</span>
            {sizeDelta !== null && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className={sizeDelta <= 0 ? 'text-emerald-700 font-medium' : 'text-slate-600'}>
                  {sizeDelta <= 0 ? `${sizeDelta}% smaller` : `+${sizeDelta}% vs original`}
                </span>
              </>
            )}
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="font-sans text-slate-600">
              {estimate.isTrueVector ? 'True Vector SVG' : `${format.toUpperCase()} Raster`}
            </span>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Back to Edit
            </button>
            <button
              type="button"
              onClick={() => {
                onDownload();
                onClose();
              }}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
