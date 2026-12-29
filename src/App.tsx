import {AlertCircle, CheckCircle2, Download, Eye, Info, Loader2, X} from 'lucide-react';
import React, {Suspense, useCallback, useEffect, useRef, useState} from 'react';
import {Aquarium} from './components/Aquarium';
import {CropWorkspace} from './components/CropWorkspace';
import {Footer} from './components/Footer';
import {Header} from './components/Header';
import {OfflineIndicator} from './components/PWAInstallButton';
import {PreviewModal} from './components/PreviewModal';
import {SettingsPanel} from './components/SettingsPanel';
import {ShareButton} from './components/ShareButton';
import {UploadDropzone} from './components/UploadDropzone';
import {WorkspaceToolbar} from './components/WorkspaceToolbar';
import {useCropHistory} from './hooks/useCropHistory';
import {useHashRoute} from './hooks/useHashRoute';
import {useOutputEstimate} from './hooks/useOutputEstimate';
import AllTools from './tools/AllTools';
import {TOOLS} from './tools/registry';
import type {
  AspectRatioConfig,
  CropRect,
  ExportSettings,
  LoadedImageAsset,
  RotationDegrees,
  SharedSizeSettings,
  ToastMessage,
  WorkspaceTab,
} from './types/editor';
import {generateOutputBlob} from './utils/exportDispatcher';
import {downloadFile, toFile} from './utils/fileOutput';
import {loadImageFile, loadSampleSvgAsset} from './utils/fileLoader';
import {
  fitCropToAspectRatio,
  formatBytes,
  getAspectRatioValue,
  getExtensionForFormat,
  getRotatedDimensions,
} from './utils/formatters';

const ToolLoading: React.FC<{label: string}> = ({label}) => (
  <div className="flex min-h-[340px] items-center justify-center rounded-xl border border-slate-200 bg-white text-sm text-slate-500">
    <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
    {label}
  </div>
);

/** Gives a tool its own colour for its icon (ToolBadge) */
function toolColor(id: string) {
  return {'--tool-color': TOOLS.find((tool) => tool.id === id)?.color} as React.CSSProperties;
}

const DEFAULT_SIZE_SETTINGS: SharedSizeSettings = {
  mode: 'original',
  percentage: 100,
  iconSize: 64,
  customWidth: 512,
  customHeight: 512,
  lockAspectRatio: true,
};

const DEFAULT_ASPECT: AspectRatioConfig = {
  preset: 'free',
  customW: 4,
  customH: 3,
};

export default function App() {
  const [view, navigate] = useHashRoute();
  const activeTab: WorkspaceTab = view === 'tools' ? 'converter' : view;
  const isImageTab = view === 'converter' || view === 'svg-cropper';
  // Tools load when first opened, then stay mounted (just hidden) so a loaded file survives tab switches
  const [openedTools, setOpenedTools] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    setOpenedTools((prev) => (prev.has(view) ? prev : new Set(prev).add(view)));
  }, [view]);
  const [incomingAudio, setIncomingAudio] = useState<File | null>(null);
  const openInAudio = useCallback(
    (file: File) => {
      setIncomingAudio(file);
      navigate('audio');
    },
    [navigate],
  );
  const [asset, setAsset] = useState<LoadedImageAsset | null>(null);
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [isDraggingCrop, setIsDraggingCrop] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Synchronized preferred output sizing across both tabs
  const [sizeSettings, setSizeSettings] = useState<SharedSizeSettings>(DEFAULT_SIZE_SETTINGS);
  const [aspectConfig, setAspectConfig] = useState<AspectRatioConfig>(DEFAULT_ASPECT);
  const [exportSettings, setExportSettings] = useState<ExportSettings>({
    format: 'png',
    quality: 88,
    svgOptimize: true,
    transparentBackground: true,
    jpgBackgroundColor: '#FFFFFF',
    filename: 'vectortrim-output',
  });

  const {
    crop,
    rotation,
    flipped,
    canUndo,
    canRedo,
    setLiveCrop,
    commitSnapshot,
    resetHistory,
    undo,
    redo,
  } = useCropHistory();

  const activeAssetUrlRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((type: ToastMessage['type'], message: string) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({id: String(Date.now()), type, message});
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3200);
  }, []);

  // Revoke active asset Object URL on unmount
  useEffect(() => {
    return () => {
      if (activeAssetUrlRef.current) {
        URL.revokeObjectURL(activeAssetUrlRef.current);
        activeAssetUrlRef.current = null;
      }
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const applyLoadedAsset = useCallback(
    (nextAsset: LoadedImageAsset, preferredTab?: WorkspaceTab) => {
      if (activeAssetUrlRef.current) {
        URL.revokeObjectURL(activeAssetUrlRef.current);
      }
      activeAssetUrlRef.current = nextAsset.previewUrl;

      setAsset(nextAsset);
      setLoadError(null);
      setZoom(1);
      resetHistory(nextAsset.naturalWidth, nextAsset.naturalHeight, 0);

      // Update custom dimension defaults when switching files while preserving preferred size mode
      setSizeSettings((prev) => ({
        ...prev,
        customWidth: nextAsset.naturalWidth,
        customHeight: nextAsset.naturalHeight,
      }));

      // Re-fit crop if a locked aspect ratio is already selected
      const lockedRatio = getAspectRatioValue(aspectConfig);
      if (lockedRatio) {
        const fitted = fitCropToAspectRatio(
          {x: 0, y: 0, width: nextAsset.naturalWidth, height: nextAsset.naturalHeight},
          nextAsset.naturalWidth,
          nextAsset.naturalHeight,
          lockedRatio,
        );
        resetHistory(nextAsset.naturalWidth, nextAsset.naturalHeight, 0);
        commitSnapshot({crop: fitted, rotation: 0, flipped: false});
      }

      const targetTab = preferredTab ?? activeTab;
      setExportSettings((prev) => ({
        ...prev,
        filename: `${nextAsset.baseName}-trimmed`,
        format:
          targetTab === 'svg-cropper'
            ? nextAsset.isSvg
              ? 'svg'
              : prev.format === 'svg'
                ? 'png'
                : prev.format
            : prev.format === 'svg'
              ? 'png'
              : prev.format,
      }));
    },
    [activeTab, aspectConfig, commitSnapshot, resetHistory],
  );

  const handleFileSelected = useCallback(
    async (file: File) => {
      setIsLoadingFile(true);
      setLoadError(null);
      try {
        const loaded = await loadImageFile(file);
        applyLoadedAsset(loaded);
        showToast('info', `Loaded ${loaded.originalName}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load the selected file.';
        setLoadError(msg);
        showToast('error', msg);
      } finally {
        setIsLoadingFile(false);
      }
    },
    [applyLoadedAsset, showToast],
  );

  const handleLoadSampleSvg = useCallback(async () => {
    setIsLoadingFile(true);
    setLoadError(null);
    try {
      const sample = await loadSampleSvgAsset();
      navigate('svg-cropper');
      applyLoadedAsset(sample, 'svg-cropper');
      showToast('info', 'Loaded VectorTrim sample SVG');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load sample SVG.';
      setLoadError(msg);
    } finally {
      setIsLoadingFile(false);
    }
  }, [applyLoadedAsset, navigate, showToast]);

  const handleClearFile = useCallback(() => {
    if (activeAssetUrlRef.current) {
      URL.revokeObjectURL(activeAssetUrlRef.current);
      activeAssetUrlRef.current = null;
    }
    setAsset(null);
    setLoadError(null);
    setPreviewOpen(false);
    setZoom(1);
    resetHistory(100, 100, 0);
    setExportSettings((prev) => ({
      ...prev,
      filename: 'vectortrim-output',
      format: activeTab === 'converter' ? (prev.format === 'svg' ? 'png' : prev.format) : prev.format,
    }));
    showToast('info', 'Workspace cleared');
  }, [activeTab, resetHistory, showToast]);

  // Global clipboard paste support (images & SVG text)
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      if (!isImageTab) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      const items = e.clipboardData?.items;
      if (!items) return;

      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void handleFileSelected(file);
            return;
          }
        }
      }

      const pastedText = e.clipboardData?.getData('text/plain')?.trim();
      if (pastedText && /^<svg[\s>]/i.test(pastedText)) {
        e.preventDefault();
        const svgFile = new File([pastedText], 'pasted-vector.svg', {
          type: 'image/svg+xml',
        });
        void handleFileSelected(svgFile);
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isImageTab, handleFileSelected]);

  // Global Undo / Redo keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isImageTab) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;

      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isImageTab, undo, redo]);

  // Switch between SVG Cropper and JPG/PNG Converter while keeping preferred size settings synced
  useEffect(() => {
    setExportSettings((prev) => {
      if (view === 'converter' && prev.format === 'svg') {
        return {...prev, format: 'png'};
      }
      if (view === 'svg-cropper' && asset?.isSvg) {
        return {...prev, format: 'svg'};
      }
      return prev;
    });
    // Only on tab changes: a newly loaded file sets its own format
  }, [view]);

  // Aspect ratio changes immediately fit the crop selection around center
  const handleAspectConfigChange = (nextConfig: AspectRatioConfig) => {
    setAspectConfig(nextConfig);
    if (!asset) return;
    const ratio = getAspectRatioValue(nextConfig);
    if (!ratio) return;

    const {width: boundsW, height: boundsH} = getRotatedDimensions(
      asset.naturalWidth,
      asset.naturalHeight,
      rotation,
    );
    const fitted = fitCropToAspectRatio(crop, boundsW, boundsH, ratio);
    commitSnapshot({crop: fitted, rotation, flipped});
  };

  const handleRotate = (direction: 'cw' | 'ccw') => {
    if (!asset) return;
    const {width: oldW, height: oldH} = getRotatedDimensions(
      asset.naturalWidth,
      asset.naturalHeight,
      rotation,
    );

    const nextRotation = (
      direction === 'cw' ? (rotation + 90) % 360 : (rotation + 270) % 360
    ) as RotationDegrees;

    // Transpose crop coordinates cleanly into the rotated frame
    const nextCrop: CropRect =
      direction === 'cw'
        ? {
            x: Math.max(0, Math.round((oldH - (crop.y + crop.height)) * 100) / 100),
            y: Math.max(0, Math.round(crop.x * 100) / 100),
            width: crop.height,
            height: crop.width,
          }
        : {
            x: Math.max(0, Math.round(crop.y * 100) / 100),
            y: Math.max(0, Math.round((oldW - (crop.x + crop.width)) * 100) / 100),
            width: crop.height,
            height: crop.width,
          };

    commitSnapshot({crop: nextCrop, rotation: nextRotation, flipped});
  };

  const handleFlip = (direction: 'horizontal' | 'vertical') => {
    if (!asset) return;
    const {width: rotW, height: rotH} = getRotatedDimensions(asset.naturalWidth, asset.naturalHeight, rotation);
    const horizontal = direction === 'horizontal';
    // The mirror comes before the rotation, so mirroring what is on screen turns the rotation around
    const nextRotation = (((horizontal ? 360 : 540) - rotation) % 360) as RotationDegrees;
    // The selection stays on the same part of the picture
    const nextCrop: CropRect = {
      ...crop,
      x: horizontal ? Math.max(0, Math.round((rotW - crop.x - crop.width) * 100) / 100) : crop.x,
      y: horizontal ? crop.y : Math.max(0, Math.round((rotH - crop.y - crop.height) * 100) / 100),
    };
    commitSnapshot({crop: nextCrop, rotation: nextRotation, flipped: !flipped});
  };

  const handleResetCrop = () => {
    if (!asset) return;
    const {width: rotW, height: rotH} = getRotatedDimensions(
      asset.naturalWidth,
      asset.naturalHeight,
      rotation,
    );
    const fullCrop: CropRect = {x: 0, y: 0, width: rotW, height: rotH};
    const ratio = getAspectRatioValue(aspectConfig);
    const nextCrop = ratio ? fitCropToAspectRatio(fullCrop, rotW, rotH, ratio) : fullCrop;
    commitSnapshot({crop: nextCrop, rotation, flipped});
  };

  const handleCropCommit = useCallback(
    (finalCrop: CropRect, startCrop: CropRect) => {
      commitSnapshot({crop: finalCrop, rotation, flipped}, {crop: startCrop, rotation, flipped});
    },
    [commitSnapshot, rotation, flipped],
  );

  const handleSizeSettingsChange = (next: SharedSizeSettings) => {
    if (next.mode === 'custom' && sizeSettings.mode !== 'custom' && asset) {
      setSizeSettings({
        ...next,
        customWidth: Math.max(1, Math.round(crop.width)),
        customHeight: Math.max(1, Math.round(crop.height)),
      });
      return;
    }
    setSizeSettings(next);
  };

  // Live debounced output estimate
  const estimate = useOutputEstimate({
    asset,
    crop,
    rotation,
    flipped,
    sizeSettings,
    exportSettings,
    isDragging: isDraggingCrop,
  });

  const effectiveFormat =
    exportSettings.format === 'svg' && asset && !asset.isSvg ? 'png' : exportSettings.format;

  const outputExtension = getExtensionForFormat(effectiveFormat);
  const createOutput = async (): Promise<File[]> => {
    if (!asset) return [];
    const blob =
      estimate.blob && !estimate.isEstimating
        ? estimate.blob
        : (await generateOutputBlob({asset, crop, rotation, flipped, sizeSettings, exportSettings})).blob;
    return [toFile(blob, exportSettings.filename, outputExtension)];
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const [file] = await createOutput();
      if (!file) return;
      downloadFile(file);
      showToast('success', `Downloaded ${effectiveFormat.toUpperCase()} (${formatBytes(file.size)})`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Download failed. Please try again.';
      showToast('error', msg);
    } finally {
      setIsDownloading(false);
    }
  };

  const aspectRatioValue = getAspectRatioValue(aspectConfig);
  const shareButton = (
    <ShareButton
      iconOnly
      extension={outputExtension}
      getFiles={createOutput}
      version={JSON.stringify([asset?.id, crop, rotation, flipped, sizeSettings, exportSettings])}
      onToast={showToast}
      disabled={!asset || isDownloading}
    />
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Header view={view} />

      <main
        id="workspace"
        className="mx-auto w-full max-w-[1440px] flex-1 px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6"
      >
        {/* Error Alert Banner */}
        {loadError && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertCircle className="h-4 w-4 text-red-600 shrink-0" aria-hidden="true" />
              <span className="truncate">{loadError}</span>
            </div>
            <button
              type="button"
              onClick={() => setLoadError(null)}
              aria-label="Dismiss error"
              className="rounded p-1 text-red-600 hover:bg-red-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {TOOLS.map(({id, label, component: Tool}) => {
          if (!Tool || !openedTools.has(id)) return null;
          return (
            <div key={id} className={view === id ? '' : 'hidden'} style={toolColor(id)}>
              <Suspense fallback={<ToolLoading label={`Loading ${label}...`} />}>
                <Tool active={view === id} onToast={showToast} onOpenInAudio={openInAudio} incomingAudio={incomingAudio} />
              </Suspense>
            </div>
          );
        })}
        {view === 'tools' && <AllTools />}
        {isImageTab && !asset && (
          <div style={toolColor(view)}>
            <UploadDropzone
              activeTab={activeTab}
              isLoading={isLoadingFile}
              onFileSelected={handleFileSelected}
              onLoadSampleSvg={handleLoadSampleSvg}
            />
          </div>
        )}
        {isImageTab && asset && (
        /* Workspace First on Mobile, Central Workspace + Right Settings Panel on Desktop */
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_356px] lg:items-start lg:gap-6">
          {/* Central Image Workspace */}
          <section
            aria-label="Image editing workspace"
            className="overflow-hidden rounded-xl border border-slate-200 bg-white"
          >
            <WorkspaceToolbar
              canUndo={canUndo}
              canRedo={canRedo}
              zoom={zoom}
              onUndo={undo}
              onRedo={redo}
              onZoomIn={() => setZoom((z) => Math.min(4, Math.round((z + 0.25) * 100) / 100))}
              onZoomOut={() =>
                setZoom((z) => Math.max(0.25, Math.round((z - 0.25) * 100) / 100))
              }
              onZoomFit={() => setZoom(1)}
              onRotateCCW={() => handleRotate('ccw')}
              onRotateCW={() => handleRotate('cw')}
              onFlip={handleFlip}
              onResetCrop={handleResetCrop}
              onReplaceFile={handleFileSelected}
              onClearFile={handleClearFile}
            />
            <CropWorkspace
              asset={asset}
              crop={crop}
              rotation={rotation}
              flipped={flipped}
              zoom={zoom}
              aspectRatio={aspectRatioValue}
              transparentBackground={exportSettings.transparentBackground}
              jpgBackgroundColor={exportSettings.jpgBackgroundColor}
              showSolidBgPreview={effectiveFormat === 'jpg'}
              onLiveCropChange={setLiveCrop}
              onCropCommit={handleCropCommit}
              onDraggingChange={setIsDraggingCrop}
              onDropFile={handleFileSelected}
            />
          </section>

          {/* Right-Side Settings Panel (Desktop) / Stacked Below Workspace (Mobile) */}
          <SettingsPanel
            activeTab={activeTab}
            asset={asset}
            aspectConfig={aspectConfig}
            sizeSettings={sizeSettings}
            exportSettings={exportSettings}
            estimate={estimate}
            isDownloading={isDownloading}
            onAspectConfigChange={handleAspectConfigChange}
            onSizeSettingsChange={handleSizeSettingsChange}
            onExportSettingsChange={setExportSettings}
            onOpenPreview={() => setPreviewOpen(true)}
            onDownload={handleDownload}
            shareButton={shareButton}
          />
        </div>
        )}
      </main>

      <Aquarium />

      <Footer aboveBar={Boolean(asset) && isImageTab} />

      {/* Mobile Compact Sticky Export Action Bar (Only when image is loaded; <= 64px height) */}
      {asset && isImageTab && (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 px-3 py-2.5 backdrop-blur-md lg:hidden">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-2.5">
            <div className="min-w-0 font-mono text-xs tabular-nums">
              <div className="font-semibold text-slate-900 truncate">
                {estimate.width}×{estimate.height} px
              </div>
              <div className="text-[11px] text-slate-500">
                {effectiveFormat.toUpperCase()} ·{' '}
                {estimate.isEstimating ? '...' : formatBytes(estimate.byteSize)}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={!estimate.blobUrl || estimate.isEstimating}
                onClick={() => setPreviewOpen(true)}
                aria-label="Preview output"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={isDownloading}
                onClick={handleDownload}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-45 whitespace-nowrap"
              >
                {isDownloading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Download</span>
              </button>
              {shareButton}
            </div>
          </div>
        </div>
      )}

      {/* Output Preview Modal */}
      {asset && (
        <PreviewModal
          open={previewOpen}
          asset={asset}
          estimate={estimate}
          format={effectiveFormat}
          filename={exportSettings.filename}
          onClose={() => setPreviewOpen(false)}
          onDownload={handleDownload}
        />
      )}

      {/* Non-Intrusive Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-5 right-4 z-50 flex max-w-xs items-center gap-2.5 rounded-lg border border-white/10 bg-[#111114] px-3.5 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {toast.type === 'success' && (
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
          )}
          {toast.type === 'error' && (
            <AlertCircle className="h-4 w-4 text-red-400 shrink-0" aria-hidden="true" />
          )}
          {toast.type === 'info' && (
            <Info className="h-4 w-4 text-indigo-400 shrink-0" aria-hidden="true" />
          )}
          <span className="truncate">{toast.message}</span>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
