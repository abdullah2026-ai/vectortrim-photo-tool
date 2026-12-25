import React, {useCallback, useEffect, useRef, useState} from 'react';
import type {CropRect, LoadedImageAsset, RotationDegrees} from '../types/editor';
import {formatBytes, getRotatedDimensions} from '../utils/formatters';

type HandleId = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'move';

interface CropWorkspaceProps {
  asset: LoadedImageAsset;
  crop: CropRect;
  rotation: RotationDegrees;
  flipped: boolean;
  zoom: number;
  aspectRatio: number | null;
  transparentBackground: boolean;
  jpgBackgroundColor: string;
  showSolidBgPreview: boolean;
  onLiveCropChange: (nextCrop: CropRect) => void;
  onCropCommit: (finalCrop: CropRect, startCrop: CropRect) => void;
  onDraggingChange: (dragging: boolean) => void;
  onDropFile: (file: File) => void;
}

const HANDLE_CURSORS: Record<Exclude<HandleId, 'move'>, string> = {
  nw: 'cursor-nwse-resize',
  n: 'cursor-ns-resize',
  ne: 'cursor-nesw-resize',
  e: 'cursor-ew-resize',
  se: 'cursor-nwse-resize',
  s: 'cursor-ns-resize',
  sw: 'cursor-nesw-resize',
  w: 'cursor-ew-resize',
};

const HANDLE_POSITIONS: Record<Exclude<HandleId, 'move'>, string> = {
  nw: 'left-0 top-0 -translate-x-1/2 -translate-y-1/2',
  n: 'left-1/2 top-0 -translate-x-1/2 -translate-y-1/2',
  ne: 'left-full top-0 -translate-x-1/2 -translate-y-1/2',
  e: 'left-full top-1/2 -translate-x-1/2 -translate-y-1/2',
  se: 'left-full top-full -translate-x-1/2 -translate-y-1/2',
  s: 'left-1/2 top-full -translate-x-1/2 -translate-y-1/2',
  sw: 'left-0 top-full -translate-x-1/2 -translate-y-1/2',
  w: 'left-0 top-1/2 -translate-x-1/2 -translate-y-1/2',
};

const HANDLE_LABELS: Record<Exclude<HandleId, 'move'>, string> = {
  nw: 'Resize top-left corner',
  n: 'Resize top edge',
  ne: 'Resize top-right corner',
  e: 'Resize right edge',
  se: 'Resize bottom-right corner',
  s: 'Resize bottom edge',
  sw: 'Resize bottom-left corner',
  w: 'Resize left edge',
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function computeResizedCrop(params: {
  handle: HandleId;
  start: CropRect;
  dx: number;
  dy: number;
  boundsW: number;
  boundsH: number;
  aspectRatio: number | null;
}): CropRect {
  const {handle, start, dx, dy, boundsW, boundsH, aspectRatio} = params;
  const minSize = Math.min(boundsW, boundsH, Math.max(12, Math.min(boundsW, boundsH) * 0.03));

  if (handle === 'move') {
    const nextX = Math.max(0, Math.min(boundsW - start.width, start.x + dx));
    const nextY = Math.max(0, Math.min(boundsH - start.height, start.y + dy));
    return {
      x: round2(nextX),
      y: round2(nextY),
      width: start.width,
      height: start.height,
    };
  }

  // Free aspect ratio resizing
  if (!aspectRatio) {
    let left = start.x;
    let top = start.y;
    let right = start.x + start.width;
    let bottom = start.y + start.height;

    if (handle.includes('w')) {
      left = Math.max(0, Math.min(right - minSize, start.x + dx));
    }
    if (handle.includes('e')) {
      right = Math.min(boundsW, Math.max(left + minSize, start.x + start.width + dx));
    }
    if (handle.includes('n')) {
      top = Math.max(0, Math.min(bottom - minSize, start.y + dy));
    }
    if (handle.includes('s')) {
      bottom = Math.min(boundsH, Math.max(top + minSize, start.y + start.height + dy));
    }

    return {
      x: round2(left),
      y: round2(top),
      width: round2(right - left),
      height: round2(bottom - top),
    };
  }

  // Locked aspect ratio resizing
  const minW = Math.max(minSize, minSize * aspectRatio);
  const minH = minW / aspectRatio;

  // Corner handles anchor the opposite corner
  if (handle === 'se' || handle === 'sw' || handle === 'ne' || handle === 'nw') {
    const anchorX = handle.includes('w') ? start.x + start.width : start.x;
    const anchorY = handle.includes('n') ? start.y + start.height : start.y;

    const maxW = handle.includes('w') ? anchorX : boundsW - anchorX;
    const maxH = handle.includes('n') ? anchorY : boundsH - anchorY;
    const clampedMaxW = Math.min(maxW, maxH * aspectRatio);

    const rawW = handle.includes('w') ? start.width - dx : start.width + dx;
    const rawH = handle.includes('n') ? start.height - dy : start.height + dy;

    // Pick dominant pointer movement axis for natural drag feel
    const proposedW =
      Math.abs(rawW - start.width) >= Math.abs(rawH * aspectRatio - start.width)
        ? rawW
        : rawH * aspectRatio;

    const newW = Math.max(Math.min(minW, clampedMaxW), Math.min(clampedMaxW, proposedW));
    const newH = newW / aspectRatio;

    const x = handle.includes('w') ? anchorX - newW : anchorX;
    const y = handle.includes('n') ? anchorY - newH : anchorY;

    return {
      x: round2(Math.max(0, x)),
      y: round2(Math.max(0, y)),
      width: round2(newW),
      height: round2(newH),
    };
  }

  // Edge handles anchor opposite edge and expand/contract symmetrically around center
  const cx = start.x + start.width / 2;
  const cy = start.y + start.height / 2;

  if (handle === 'e' || handle === 'w') {
    const anchorX = handle === 'w' ? start.x + start.width : start.x;
    const maxAvailW = handle === 'w' ? anchorX : boundsW - anchorX;
    const maxHalfH = Math.min(cy, boundsH - cy);
    const maxWByH = Math.min(boundsH, maxHalfH * 2) * aspectRatio;
    const maxW = Math.min(maxAvailW, maxWByH);

    const rawW = handle === 'w' ? start.width - dx : start.width + dx;
    const newW = Math.max(Math.min(minW, maxW), Math.min(maxW, rawW));
    const newH = newW / aspectRatio;

    const x = handle === 'w' ? anchorX - newW : anchorX;
    const y = Math.max(0, Math.min(boundsH - newH, cy - newH / 2));

    return {
      x: round2(x),
      y: round2(y),
      width: round2(newW),
      height: round2(newH),
    };
  }

  // 'n' or 's' edge
  const anchorY = handle === 'n' ? start.y + start.height : start.y;
  const maxAvailH = handle === 'n' ? anchorY : boundsH - anchorY;
  const maxHalfW = Math.min(cx, boundsW - cx);
  const maxHByW = Math.min(boundsW, maxHalfW * 2) / aspectRatio;
  const maxH = Math.min(maxAvailH, maxHByW);

  const rawH = handle === 'n' ? start.height - dy : start.height + dy;
  const newH = Math.max(Math.min(minH, maxH), Math.min(maxH, rawH));
  const newW = newH * aspectRatio;

  const y = handle === 'n' ? anchorY - newH : anchorY;
  const x = Math.max(0, Math.min(boundsW - newW, cx - newW / 2));

  return {
    x: round2(x),
    y: round2(y),
    width: round2(newW),
    height: round2(newH),
  };
}

export const CropWorkspace: React.FC<CropWorkspaceProps> = ({
  asset,
  crop,
  rotation,
  flipped,
  zoom,
  aspectRatio,
  transparentBackground,
  jpgBackgroundColor,
  showSolidBgPreview,
  onLiveCropChange,
  onCropCommit,
  onDraggingChange,
  onDropFile,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState({width: 680, height: 460});
  const [isDragOverFile, setIsDragOverFile] = useState(false);

  // Active pointer drag reference
  const dragRef = useRef<{
    handle: HandleId;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startCrop: CropRect;
    latestCrop: CropRect;
    scale: number;
  } | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({width: rect.width, height: rect.height});
      }
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const {width: rotW, height: rotH} = getRotatedDimensions(
    asset.naturalWidth,
    asset.naturalHeight,
    rotation,
  );

  // Fit rotated artwork comfortably inside stage with room for edge handles
  const pad = stageSize.width < 520 ? 32 : 44;
  const availW = Math.max(120, stageSize.width - pad * 2);
  const availH = Math.max(120, stageSize.height - pad * 2);
  const baseScale = Math.min(availW / Math.max(1, rotW), availH / Math.max(1, rotH), 2.5);
  const effectiveScale = baseScale * zoom;

  const dispW = Math.max(24, rotW * effectiveScale);
  const dispH = Math.max(24, rotH * effectiveScale);
  const imgW = asset.naturalWidth * effectiveScale;
  const imgH = asset.naturalHeight * effectiveScale;

  const cropLeftPx = crop.x * effectiveScale;
  const cropTopPx = crop.y * effectiveScale;
  const cropWidthPx = Math.max(8, crop.width * effectiveScale);
  const cropHeightPx = Math.max(8, crop.height * effectiveScale);

  const handlePointerDown = useCallback(
    (handle: HandleId) => (e: React.PointerEvent<HTMLElement>) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);

      dragRef.current = {
        handle,
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startCrop: {...crop},
        latestCrop: {...crop},
        scale: effectiveScale,
      };
      onDraggingChange(true);
    },
    [crop, effectiveScale, onDraggingChange],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      e.preventDefault();

      const dx = (e.clientX - drag.startClientX) / drag.scale;
      const dy = (e.clientY - drag.startClientY) / drag.scale;

      const next = computeResizedCrop({
        handle: drag.handle,
        start: drag.startCrop,
        dx,
        dy,
        boundsW: rotW,
        boundsH: rotH,
        aspectRatio,
      });

      drag.latestCrop = next;
      onLiveCropChange(next);
    },
    [rotW, rotH, aspectRatio, onLiveCropChange],
  );

  const finishDrag = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;

      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }

      const {latestCrop, startCrop} = drag;
      dragRef.current = null;
      onDraggingChange(false);
      onCropCommit(latestCrop, startCrop);
    },
    [onCropCommit, onDraggingChange],
  );

  const handleKeyboardNudge = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 1;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else return;

    e.preventDefault();
    const nextX = Math.max(0, Math.min(rotW - crop.width, crop.x + dx));
    const nextY = Math.max(0, Math.min(rotH - crop.height, crop.y + dy));
    const nextCrop = {...crop, x: round2(nextX), y: round2(nextY)};
    onCropCommit(nextCrop, crop);
  };

  const handles: Array<Exclude<HandleId, 'move'>> = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

  return (
    <div
      className="relative flex flex-col bg-slate-100/70"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOverFile(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setIsDragOverFile(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOverFile(false);
        const file = e.dataTransfer.files?.[0];
        if (file) onDropFile(file);
      }}
    >
      {/* Interactive Stage */}
      <div
        ref={stageRef}
        className="relative h-[340px] sm:h-[460px] lg:h-[540px] w-full overflow-auto overscroll-contain flex items-center justify-center p-6 sm:p-10 select-none"
      >
        <div
          className={`relative shrink-0 shadow-sm ring-1 ring-slate-300/80 ${
            showSolidBgPreview || !transparentBackground ? '' : 'checkerboard-stage'
          }`}
          style={{
            width: `${dispW}px`,
            height: `${dispH}px`,
            backgroundColor:
              showSolidBgPreview || !transparentBackground ? jpgBackgroundColor : undefined,
          }}
        >
          {/* Isolated Safe Image Preview (never dangerouslySetInnerHTML) */}
          <img
            src={asset.previewUrl}
            alt={`Workspace preview of ${asset.originalName}`}
            draggable={false}
            referrerPolicy="no-referrer"
            className="pointer-events-none select-none max-w-none"
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: `${imgW}px`,
              height: `${imgH}px`,
              transform: `translate(-50%, -50%) rotate(${rotation}deg)${flipped ? ' scaleX(-1)' : ''}`,
            }}
          />

          {/* Semi-transparent outside crop mask (4 panels around selection) */}
          <div
            className="pointer-events-none absolute left-0 top-0 right-0 bg-slate-950/45"
            style={{height: `${cropTopPx}px`}}
          />
          <div
            className="pointer-events-none absolute left-0 right-0 bottom-0 bg-slate-950/45"
            style={{top: `${cropTopPx + cropHeightPx}px`}}
          />
          <div
            className="pointer-events-none absolute left-0 bg-slate-950/45"
            style={{
              top: `${cropTopPx}px`,
              height: `${cropHeightPx}px`,
              width: `${cropLeftPx}px`,
            }}
          />
          <div
            className="pointer-events-none absolute right-0 bg-slate-950/45"
            style={{
              top: `${cropTopPx}px`,
              height: `${cropHeightPx}px`,
              left: `${cropLeftPx + cropWidthPx}px`,
            }}
          />

          {/* Active Interactive Crop Selection Box */}
          <div
            role="application"
            tabIndex={0}
            aria-label="Interactive crop region. Drag to move or use arrow keys to nudge."
            onKeyDown={handleKeyboardNudge}
            onPointerDown={handlePointerDown('move')}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            className="absolute cursor-move touch-none border-2 border-indigo-500 shadow-[0_0_0_1px_rgba(255,255,255,0.8)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            style={{
              left: `${cropLeftPx}px`,
              top: `${cropTopPx}px`,
              width: `${cropWidthPx}px`,
              height: `${cropHeightPx}px`,
            }}
          >
            {/* Rule-of-thirds visual guides */}
            <div className="pointer-events-none absolute inset-0">
              <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/55" />
              <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/55" />
              <div className="absolute top-1/3 left-0 right-0 h-px bg-white/55" />
              <div className="absolute top-2/3 left-0 right-0 h-px bg-white/55" />
            </div>

            {/* 8 Touch-Friendly Resize Handles (44x44px hitboxes on touch devices) */}
            {handles.map((handle) => {
              const isCorner = handle.length === 2;
              return (
                <button
                  key={handle}
                  type="button"
                  aria-label={HANDLE_LABELS[handle]}
                  onPointerDown={handlePointerDown(handle)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishDrag}
                  onPointerCancel={finishDrag}
                  className={`absolute ${HANDLE_POSITIONS[handle]} ${HANDLE_CURSORS[handle]} z-10 flex h-11 w-11 items-center justify-center touch-none focus-visible:outline-none group`}
                >
                  <span
                    className={`block bg-white border-2 border-indigo-600 shadow-sm transition-transform group-hover:scale-115 group-focus-visible:ring-2 group-focus-visible:ring-indigo-500 ${
                      isCorner
                        ? 'h-3.5 w-3.5 rounded-[3px]'
                        : handle === 'n' || handle === 's'
                          ? 'h-2.5 w-6 rounded-xs'
                          : 'h-6 w-2.5 rounded-xs'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Drag-over replacement overlay */}
        {isDragOverFile && (
          <div className="pointer-events-none absolute inset-3 z-20 flex items-center justify-center rounded-xl border-2 border-dashed border-indigo-500 bg-indigo-50/90 backdrop-blur-xs">
            <p className="font-display text-sm font-semibold text-indigo-800">
              Release to open new file
            </p>
          </div>
        )}
      </div>

      {/* Quiet Unboxed Status Strip (Zero-Pill Discipline) */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
          <span className="font-medium text-slate-900 truncate max-w-[200px] sm:max-w-[280px]">
            {asset.originalName}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono tabular-nums text-slate-500">
            {asset.naturalWidth} × {asset.naturalHeight} px
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono tabular-nums text-slate-500">
            {formatBytes(asset.fileSize)}
          </span>
        </div>

        <div className="flex items-center gap-x-2 font-mono tabular-nums text-[11px] sm:text-xs text-slate-500">
          <span>
            Selection: {Math.round(crop.width)} × {Math.round(crop.height)} px
          </span>
          {(rotation !== 0 || flipped) && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>{flipped ? 'Flipped' : `${rotation}°`}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
