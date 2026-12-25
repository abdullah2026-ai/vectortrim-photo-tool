import {Download, Eye, Link2, Link2Off, Loader2} from 'lucide-react';
import React from 'react';
import type {
  AspectRatioConfig,
  AspectRatioPreset,
  ExportFormat,
  ExportSettings,
  LoadedImageAsset,
  OutputEstimate,
  SharedSizeSettings,
  SizeMode,
  WorkspaceTab,
} from '../types/editor';
import {formatBytes, getExtensionForFormat} from '../utils/formatters';
import {CollapsibleSection} from './CollapsibleSection';

interface SettingsPanelProps {
  activeTab: WorkspaceTab;
  asset: LoadedImageAsset | null;
  aspectConfig: AspectRatioConfig;
  sizeSettings: SharedSizeSettings;
  exportSettings: ExportSettings;
  estimate: OutputEstimate;
  isDownloading: boolean;
  onAspectConfigChange: (next: AspectRatioConfig) => void;
  onSizeSettingsChange: (next: SharedSizeSettings) => void;
  onExportSettingsChange: (next: ExportSettings) => void;
  onOpenPreview: () => void;
  onDownload: () => void;
  shareButton: React.ReactNode;
}

const ASPECT_PRESETS: Array<{id: AspectRatioPreset; label: string}> = [
  {id: 'free', label: 'Free'},
  {id: '1:1', label: '1:1'},
  {id: '16:9', label: '16:9'},
  {id: '4:3', label: '4:3'},
  {id: '3:2', label: '3:2'},
  {id: '9:16', label: '9:16'},
  {id: 'custom', label: 'Custom'},
];

const SIZE_MODES: Array<{id: SizeMode; label: string}> = [
  {id: 'original', label: 'Original'},
  {id: 'percentage', label: '% Scale'},
  {id: '2x', label: '2x'},
  {id: 'icon', label: 'Icon'},
  {id: 'custom', label: 'Custom'},
];

const ICON_SIZES = [16, 32, 48, 64, 128, 180, 192, 256, 512];

const BG_SWATCHES = ['#FFFFFF', '#0F172A', '#F8FAFC', '#EEF2FF', '#000000'];

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  activeTab,
  asset,
  aspectConfig,
  sizeSettings,
  exportSettings,
  estimate,
  isDownloading,
  onAspectConfigChange,
  onSizeSettingsChange,
  onExportSettingsChange,
  onOpenPreview,
  onDownload,
  shareButton,
}) => {
  const availableFormats: Array<{id: ExportFormat; label: string; disabled?: boolean}> =
    activeTab === 'svg-cropper'
      ? [
          {id: 'svg', label: 'SVG', disabled: asset !== null && !asset.isSvg},
          {id: 'png', label: 'PNG'},
          {id: 'jpg', label: 'JPG'},
          {id: 'webp', label: 'WebP'},
          {id: 'ico', label: 'ICO'},
        ]
      : [
          {id: 'png', label: 'PNG'},
          {id: 'jpg', label: 'JPG'},
          {id: 'webp', label: 'WebP'},
          {id: 'ico', label: 'ICO'},
        ];

  const effectiveFormat: ExportFormat =
    exportSettings.format === 'svg' && asset && !asset.isSvg ? 'png' : exportSettings.format;

  const isLossyFormat = effectiveFormat === 'jpg' || effectiveFormat === 'webp';
  const supportsTransparency = effectiveFormat !== 'jpg';

  const handleCustomDimension = (axis: 'width' | 'height', rawVal: string) => {
    const parsed = Math.max(1, Math.min(8192, parseInt(rawVal, 10) || 1));
    if (!sizeSettings.lockAspectRatio) {
      onSizeSettingsChange({
        ...sizeSettings,
        customWidth: axis === 'width' ? parsed : sizeSettings.customWidth,
        customHeight: axis === 'height' ? parsed : sizeSettings.customHeight,
      });
      return;
    }

    const baseRatio =
      sizeSettings.customWidth > 0 && sizeSettings.customHeight > 0
        ? sizeSettings.customWidth / sizeSettings.customHeight
        : 1;

    if (axis === 'width') {
      onSizeSettingsChange({
        ...sizeSettings,
        customWidth: parsed,
        customHeight: Math.max(1, Math.round(parsed / baseRatio)),
      });
    } else {
      onSizeSettingsChange({
        ...sizeSettings,
        customWidth: Math.max(1, Math.round(parsed * baseRatio)),
        customHeight: parsed,
      });
    }
  };

  const aspectSummary =
    aspectConfig.preset === 'custom'
      ? `${aspectConfig.customW}:${aspectConfig.customH}`
      : aspectConfig.preset === 'free'
        ? 'Free'
        : aspectConfig.preset;

  const sizeSummary =
    sizeSettings.mode === 'original'
      ? 'Original'
      : sizeSettings.mode === '2x'
        ? '2×'
        : sizeSettings.mode === 'percentage'
          ? `${sizeSettings.percentage}%`
          : sizeSettings.mode === 'icon'
            ? `${sizeSettings.iconSize}px`
            : `${sizeSettings.customWidth}×${sizeSettings.customHeight}`;

  const exportSummary = `${effectiveFormat.toUpperCase()}${
    isLossyFormat ? ` · ${exportSettings.quality}%` : ''
  }`;

  return (
    <aside
      aria-label="Image output settings"
      className="flex flex-col rounded-xl border border-slate-200 bg-white lg:sticky lg:top-[84px] lg:max-h-[calc(100vh-104px)] overflow-hidden"
    >
      {/* Scrollable Collapsible Sections */}
      <div className="flex-1 overflow-y-auto">
        {/* 1. Aspect Ratio */}
        <CollapsibleSection title="Aspect Ratio" summary={aspectSummary} defaultOpen>
          <div className="grid grid-cols-4 gap-1.5">
            {ASPECT_PRESETS.map((item) => {
              const active = aspectConfig.preset === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onAspectConfigChange({...aspectConfig, preset: item.id})}
                  className={`min-h-[36px] rounded-md border px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 ${
                    active
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {aspectConfig.preset === 'custom' && (
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 pt-1">
              <label className="block">
                <span className="sr-only">Custom ratio width</span>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={aspectConfig.customW}
                  onChange={(e) =>
                    onAspectConfigChange({
                      ...aspectConfig,
                      customW: Math.max(1, parseFloat(e.target.value) || 1),
                    })
                  }
                  className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none"
                  placeholder="W"
                />
              </label>
              <span className="font-mono text-xs text-slate-400">:</span>
              <label className="block">
                <span className="sr-only">Custom ratio height</span>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={aspectConfig.customH}
                  onChange={(e) =>
                    onAspectConfigChange({
                      ...aspectConfig,
                      customH: Math.max(1, parseFloat(e.target.value) || 1),
                    })
                  }
                  className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none"
                  placeholder="H"
                />
              </label>
            </div>
          )}
        </CollapsibleSection>

        {/* 2. Output Dimensions (Synchronized across tabs) */}
        <CollapsibleSection title="Output Size" summary={sizeSummary} defaultOpen>
          <div className="grid grid-cols-5 gap-1 rounded-lg bg-slate-100 p-1">
            {SIZE_MODES.map((m) => {
              const active = sizeSettings.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSizeSettingsChange({...sizeSettings, mode: m.id})}
                  className={`min-h-[32px] rounded-md px-1.5 py-1 text-[11px] font-medium transition-all whitespace-nowrap ${
                    active
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {sizeSettings.mode === 'percentage' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">Scale percentage</span>
                <span className="font-mono tabular-nums font-medium text-slate-900">
                  {sizeSettings.percentage}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={300}
                step={5}
                value={sizeSettings.percentage}
                onChange={(e) =>
                  onSizeSettingsChange({
                    ...sizeSettings,
                    percentage: Number(e.target.value),
                  })
                }
                aria-label="Output scale percentage"
                className="vt-slider w-full"
              />
              <div className="flex items-center gap-1.5">
                {[25, 50, 75, 100, 150].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => onSizeSettingsChange({...sizeSettings, percentage: pct})}
                    className={`flex-1 rounded border py-1 font-mono text-[11px] tabular-nums transition-colors ${
                      sizeSettings.percentage === pct
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>
          )}

          {sizeSettings.mode === 'icon' && (
            <div className="grid grid-cols-3 gap-1.5">
              {ICON_SIZES.map((dim) => {
                const active = sizeSettings.iconSize === dim;
                const cappedNote = effectiveFormat === 'ico' && dim > 256;
                return (
                  <button
                    key={dim}
                    type="button"
                    onClick={() => onSizeSettingsChange({...sizeSettings, iconSize: dim})}
                    className={`min-h-[34px] rounded-md border px-2 py-1 font-mono text-xs tabular-nums transition-colors ${
                      active
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700 font-medium'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                    title={cappedNote ? 'ICO format caps output at 256×256' : `${dim}×${dim} pixels`}
                  >
                    {dim}×{dim}
                  </button>
                );
              })}
            </div>
          )}

          {sizeSettings.mode === 'custom' && (
            <div className="flex items-end gap-2">
              <label className="flex-1">
                <span className="mb-1 block text-xs text-slate-600">Width (px)</span>
                <input
                  type="number"
                  min={1}
                  max={8192}
                  value={sizeSettings.customWidth}
                  onChange={(e) => handleCustomDimension('width', e.target.value)}
                  className="w-full rounded-md border border-slate-200 px-2.5 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </label>

              <button
                type="button"
                onClick={() =>
                  onSizeSettingsChange({
                    ...sizeSettings,
                    lockAspectRatio: !sizeSettings.lockAspectRatio,
                  })
                }
                title={sizeSettings.lockAspectRatio ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
                aria-label={sizeSettings.lockAspectRatio ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
                className={`mb-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border transition-colors ${
                  sizeSettings.lockAspectRatio
                    ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                }`}
              >
                {sizeSettings.lockAspectRatio ? (
                  <Link2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Link2Off className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <label className="flex-1">
                <span className="mb-1 block text-xs text-slate-600">Height (px)</span>
                <input
                  type="number"
                  min={1}
                  max={8192}
                  value={sizeSettings.customHeight}
                  onChange={(e) => handleCustomDimension('height', e.target.value)}
                  className="w-full rounded-md border border-slate-200 px-2.5 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </label>
            </div>
          )}

          <p className="text-[11px] text-slate-500">
            Preferred size stays synced between SVG Cropper and Converter.
            {effectiveFormat === 'ico' && ' ICO exports automatically fit within 256×256.'}
          </p>
        </CollapsibleSection>

        {/* 3. Export & Compression */}
        <CollapsibleSection title="Export & Quality" summary={exportSummary} defaultOpen>
          {/* Format Buttons */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-600">Output Format</span>
            <div
              className={`grid gap-1.5 ${
                availableFormats.length === 5 ? 'grid-cols-5' : 'grid-cols-4'
              }`}
            >
              {availableFormats.map((fmt) => {
                const active = effectiveFormat === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    disabled={fmt.disabled}
                    onClick={() =>
                      onExportSettingsChange({
                        ...exportSettings,
                        format: fmt.id,
                      })
                    }
                    className={`min-h-[36px] rounded-md border px-1.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${
                      active
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {fmt.label}
                  </button>
                );
              })}
            </div>
            {effectiveFormat === 'svg' && asset?.isSvg && (
              <p className="mt-1.5 text-[11px] text-indigo-700">
                Genuine vector export — preserves paths, gradients, filters, masks &amp; clip paths.
              </p>
            )}
          </div>

          {/* Quality Slider (JPG / WebP) */}
          {isLossyFormat && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="quality-slider" className="text-slate-600">
                  Compression Quality
                </label>
                <span className="font-mono tabular-nums font-medium text-slate-900">
                  {exportSettings.quality}%
                </span>
              </div>
              <input
                id="quality-slider"
                type="range"
                min={10}
                max={100}
                step={1}
                value={exportSettings.quality}
                onChange={(e) =>
                  onExportSettingsChange({
                    ...exportSettings,
                    quality: Number(e.target.value),
                  })
                }
                className="vt-slider w-full"
              />
            </div>
          )}

          {/* SVG Optimization Toggle */}
          {effectiveFormat === 'svg' && (
            <label className="flex items-center justify-between gap-3 py-1 cursor-pointer">
              <div>
                <span className="block text-xs font-medium text-slate-800">
                  Compact SVG markup
                </span>
                <span className="block text-[11px] text-slate-500">
                  Strips comments &amp; excess whitespace without altering shapes
                </span>
              </div>
              <input
                type="checkbox"
                checked={exportSettings.svgOptimize}
                onChange={(e) =>
                  onExportSettingsChange({
                    ...exportSettings,
                    svgOptimize: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
            </label>
          )}

          {/* Transparency & Custom JPG Background */}
          {effectiveFormat !== 'svg' && (
            <div className="space-y-2.5 pt-0.5">
              {supportsTransparency && (
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="text-xs font-medium text-slate-700">
                    Preserve transparent background
                  </span>
                  <input
                    type="checkbox"
                    checked={exportSettings.transparentBackground}
                    onChange={(e) =>
                      onExportSettingsChange({
                        ...exportSettings,
                        transparentBackground: e.target.checked,
                      })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                </label>
              )}

              {(!supportsTransparency || !exportSettings.transparentBackground) && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-600">
                      {effectiveFormat === 'jpg' ? 'JPG Background Color' : 'Fill Background Color'}
                    </span>
                    <span className="font-mono text-[11px] uppercase text-slate-500">
                      {exportSettings.jpgBackgroundColor}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={exportSettings.jpgBackgroundColor}
                      onChange={(e) =>
                        onExportSettingsChange({
                          ...exportSettings,
                          jpgBackgroundColor: e.target.value,
                        })
                      }
                      aria-label="Pick custom background color"
                      className="h-8 w-9 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                    />
                    <div className="flex items-center gap-1.5">
                      {BG_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() =>
                            onExportSettingsChange({
                              ...exportSettings,
                              jpgBackgroundColor: hex,
                            })
                          }
                          aria-label={`Set background color ${hex}`}
                          className={`h-7 w-7 rounded-md border transition-transform hover:scale-105 ${
                            exportSettings.jpgBackgroundColor.toLowerCase() === hex.toLowerCase()
                              ? 'border-indigo-600 ring-2 ring-indigo-200'
                              : 'border-slate-300'
                          }`}
                          style={{backgroundColor: hex}}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Custom Filename */}
          <div>
            <label htmlFor="output-filename" className="mb-1 block text-xs font-medium text-slate-600">
              Output Filename
            </label>
            <div className="flex items-center rounded-md border border-slate-200 bg-white focus-within:border-indigo-500">
              <input
                id="output-filename"
                type="text"
                value={exportSettings.filename}
                onChange={(e) =>
                  onExportSettingsChange({
                    ...exportSettings,
                    filename: e.target.value,
                  })
                }
                placeholder="vectortrim-output"
                className="w-full min-w-0 bg-transparent px-2.5 py-2 text-xs text-slate-900 focus:outline-none"
              />
              <span className="border-l border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-500 shrink-0">
                .{getExtensionForFormat(effectiveFormat)}
              </span>
            </div>
          </div>
        </CollapsibleSection>
      </div>

      {/* Sticky Export Footer */}
      <div className="border-t border-slate-200 bg-slate-50/90 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-mono tabular-nums text-slate-700 min-w-0">
            {asset ? (
              <>
                <span className="font-semibold text-slate-900">
                  {estimate.width} × {estimate.height} px
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="text-slate-600">
                  {estimate.isEstimating ? 'Calculating...' : formatBytes(estimate.byteSize)}
                </span>
              </>
            ) : (
              <span className="font-sans text-slate-500">Load an image to estimate output</span>
            )}
          </div>
          {asset && estimate.isTrueVector && (
            <span className="text-[11px] font-medium text-indigo-700 whitespace-nowrap">
              Vector
            </span>
          )}
        </div>

        {estimate.error && (
          <p className="text-xs text-red-600" role="alert">
            {estimate.error}
          </p>
        )}

        <div className="grid grid-cols-[auto_1fr_auto] gap-2">
          <button
            type="button"
            disabled={!asset || !estimate.blobUrl || estimate.isEstimating}
            onClick={onOpenPreview}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-45 disabled:pointer-events-none transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span className="max-[359px]:sr-only">Preview</span>
          </button>

          <button
            type="button"
            disabled={!asset || isDownloading}
            onClick={onDownload}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            {isDownloading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Download {effectiveFormat.toUpperCase()}</span>
          </button>
          {shareButton}
        </div>
      </div>
    </aside>
  );
};
