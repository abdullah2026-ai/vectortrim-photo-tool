import type React from 'react';
import {useRef, useState} from 'react';
import type {LoadedImageAsset} from '../types/editor';
import {type Corners, isValidQuad, type Point} from '../utils/documentScan';

const NAMES = ['Top left', 'Top right', 'Bottom right', 'Bottom left'];
const ZOOM = 3;
const LENS = 112;
const clamp = (value: number) => Math.max(0, Math.min(1, value));

interface CornerEditorProps {
  asset: LoadedImageAsset;
  corners: Corners;
  onChange: (corners: Corners) => void;
}

/** Four handles to put on the corners of the paper, with a magnifier because the finger hides the spot. */
export const CornerEditor: React.FC<CornerEditorProps> = ({asset, corners, onChange}) => {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const grabRef = useRef<Point>({x: 0, y: 0});
  const [dragging, setDragging] = useState<number | null>(null);

  const moveTo = (index: number, x: number, y: number) => {
    const next = corners.map((corner, i) => (i === index ? {x: clamp(x), y: clamp(y)} : corner)) as Corners;
    if (isValidQuad(next)) onChange(next);
  };

  const toShare = (e: React.PointerEvent): Point => {
    const box = boxRef.current!.getBoundingClientRect();
    return {x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height};
  };

  const outline = corners.map(({x, y}) => `${x} ${y}`).join(' L');
  const active = dragging === null ? null : corners[dragging];
  const box = boxRef.current?.getBoundingClientRect();

  return (
    <div className="flex justify-center p-3">
      <div ref={boxRef} className="relative select-none">
        <img src={asset.previewUrl} alt="Photo of the page" draggable={false} className="block max-h-[60vh] max-w-full rounded-md" />
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          <path d={`M0 0H1V1H0Z M${outline}Z`} fillRule="evenodd" fill="rgb(15 23 42 / 0.5)" />
          <path d={`M${outline}Z`} fill="none" stroke="#6366f1" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
        </svg>
        {corners.map((corner, i) => (
          <button
            key={NAMES[i]}
            type="button"
            aria-label={`${NAMES[i]} corner. Drag it, or use the arrow keys.`}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const point = toShare(e);
              grabRef.current = {x: corner.x - point.x, y: corner.y - point.y};
              setDragging(i);
            }}
            onPointerMove={(e) => {
              if (dragging !== i) return;
              const point = toShare(e);
              moveTo(i, point.x + grabRef.current.x, point.y + grabRef.current.y);
            }}
            onLostPointerCapture={() => setDragging(null)}
            onKeyDown={(e) => {
              const step = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key];
              if (!step) return;
              e.preventDefault();
              moveTo(i, corner.x + step[0] * 0.005, corner.y + step[1] * 0.005);
            }}
            style={{left: `${corner.x * 100}%`, top: `${corner.y * 100}%`}}
            className="absolute flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-indigo-600"
          >
            <span className="h-6 w-6 rounded-full border-[3px] border-[#6366f1] bg-[rgb(255_255_255/0.75)] shadow-md" />
          </button>
        ))}
        {active && box && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-2 z-10 overflow-hidden rounded-full border-2 border-[#6366f1] shadow-lg"
            style={{
              width: LENS,
              height: LENS,
              // On the other side of the photo, so the finger does not cover it
              ...(active.x < 0.5 ? {right: 8} : {left: 8}),
              backgroundColor: '#18181b',
              backgroundImage: `url("${asset.previewUrl}")`,
              backgroundRepeat: 'no-repeat',
              backgroundSize: `${box.width * ZOOM}px ${box.height * ZOOM}px`,
              backgroundPosition: `${LENS / 2 - 2 - active.x * box.width * ZOOM}px ${LENS / 2 - 2 - active.y * box.height * ZOOM}px`,
            }}
          >
            <span className="absolute left-1/2 top-0 h-full w-px bg-[#6366f1]" />
            <span className="absolute left-0 top-1/2 h-px w-full bg-[#6366f1]" />
          </div>
        )}
      </div>
    </div>
  );
};
