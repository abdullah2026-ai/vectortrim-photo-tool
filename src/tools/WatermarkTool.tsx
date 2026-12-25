import {Stamp} from 'lucide-react';
import type React from 'react';
import {useEffect, useRef, useState} from 'react';
import {FileDropzone, IMAGE_ACCEPT, PickButtons} from '../components/FilePicker';
import {ResultActions} from '../components/ResultActions';
import {Choice, Field, Slider, TEXT_INPUT, ToolWorkspace} from '../components/ToolUi';
import type {LoadedImageAsset} from '../types/editor';
import {loadImageFile} from '../utils/fileLoader';
import {toFile} from '../utils/fileOutput';
import {canvasToBlob, loadHtmlImage} from '../utils/rasterProcessor';
import type {ToolProps} from './registry';

interface Picture {
  asset: LoadedImageAsset;
  element: HTMLImageElement;
}

interface Mark {
  kind: 'text' | 'logo';
  text: string;
  color: string;
  /** Width of the mark as a share of the photo width, 0..1 */
  size: number;
  opacity: number;
  rotation: number;
  repeat: 'once' | 'tile';
  /** Centre of the mark, 0..1 of the photo */
  x: number;
  y: number;
}

const DEFAULT_MARK: Mark = {
  kind: 'text',
  text: 'ABD NIMIT',
  color: '#ffffff',
  size: 0.35,
  opacity: 0.7,
  rotation: 0,
  repeat: 'once',
  x: 0.75,
  y: 0.92,
};

const PREVIEW_SIDE = 1400;
/** iPhones refuse canvases above about 16.7 million pixels */
const MAX_PIXELS = 16_000_000;

const pictureSize = ({asset}: Picture) => ({width: asset.naturalWidth, height: asset.naturalHeight});

/** Draws the photo and its mark; the preview and the saved file use the same code. */
function drawMarked(canvas: HTMLCanvasElement, base: Picture, logo: Picture | null, mark: Mark, scale: number) {
  const natural = pictureSize(base);
  const width = Math.max(1, Math.round(natural.width * scale));
  const height = Math.max(1, Math.round(natural.height * scale));
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser could not open a drawing canvas.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(base.element, 0, 0, width, height);

  const markWidth = width * mark.size;
  let markHeight: number;
  let paint: () => void;
  if (mark.kind === 'logo') {
    if (!logo) return;
    const size = pictureSize(logo);
    markHeight = (markWidth * size.height) / size.width;
    paint = () => ctx.drawImage(logo.element, -markWidth / 2, -markHeight / 2, markWidth, markHeight);
  } else {
    const text = mark.text.trim();
    if (!text) return;
    const font = (px: number) => `700 ${px}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.font = font(100);
    const fontSize = (100 * markWidth) / Math.max(1, ctx.measureText(text).width);
    markHeight = fontSize;
    ctx.font = font(fontSize);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = mark.color;
    // Thin shadow keeps the text readable on any photo
    ctx.shadowColor = 'rgb(0 0 0 / 0.45)';
    ctx.shadowBlur = fontSize * 0.08;
    paint = () => ctx.fillText(text, 0, 0);
  }

  ctx.globalAlpha = mark.opacity;
  const paintAt = (x: number, y: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((mark.rotation * Math.PI) / 180);
    paint();
    ctx.restore();
  };
  const centreX = mark.x * width;
  const centreY = mark.y * height;
  if (mark.repeat === 'once') {
    paintAt(centreX, centreY);
    return;
  }
  const stepX = markWidth * 1.4;
  const stepY = Math.max(markHeight * 2.5, markWidth * 0.5);
  for (let y = (centreY % stepY) - stepY; y < height + stepY; y += stepY) {
    for (let x = (centreX % stepX) - stepX; x < width + stepX; x += stepX) paintAt(x, y);
  }
}

export default function WatermarkTool({onToast}: ToolProps) {
  const [base, setBase] = useState<Picture | null>(null);
  const [logo, setLogo] = useState<Picture | null>(null);
  const [mark, setMark] = useState(DEFAULT_MARK);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const update = (change: Partial<Mark>) => setMark((prev) => ({...prev, ...change}));

  useEffect(() => () => void (base && URL.revokeObjectURL(base.asset.previewUrl)), [base]);
  useEffect(() => () => void (logo && URL.revokeObjectURL(logo.asset.previewUrl)), [logo]);

  useEffect(() => {
    if (!base || !canvasRef.current) return;
    const {width, height} = pictureSize(base);
    drawMarked(canvasRef.current, base, logo, mark, Math.min(1, PREVIEW_SIDE / Math.max(width, height)));
  }, [base, logo, mark]);

  const open = async (file: File, use: (picture: Picture) => void) => {
    try {
      const asset = await loadImageFile(file);
      use({asset, element: await loadHtmlImage(asset.previewUrl)});
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not open that image.');
    }
  };

  if (!base) {
    return (
      <FileDropzone
        icon={Stamp}
        title="Drop a photo to watermark"
        description="Add your name or logo, drag it anywhere, and make it bigger or smaller."
        accept={IMAGE_ACCEPT}
        label="Choose Photo"
        inputLabel="Photo to watermark"
        camera
        onFiles={([file]) => void open(file, setBase)}
        hint={<span>JPG, PNG, WebP, SVG · works offline</span>}
      />
    );
  }

  const placeAt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const clamp = (value: number) => Math.max(0, Math.min(1, value));
    update({x: clamp((e.clientX - box.left) / box.width), y: clamp((e.clientY - box.top) / box.height)});
  };

  const extension = base.asset.mimeType === 'image/jpeg' ? 'jpg' : 'png';
  const createImage = async () => {
    const {width, height} = pictureSize(base);
    const canvas = document.createElement('canvas');
    drawMarked(canvas, base, logo, mark, Math.min(1, Math.sqrt(MAX_PIXELS / (width * height))));
    const blob = await canvasToBlob(canvas, extension === 'jpg' ? 'image/jpeg' : 'image/png', 0.92);
    canvas.width = 0;
    return [toFile(blob, `${base.asset.baseName}-watermark`, extension)];
  };

  return (
    <ToolWorkspace
      label="Watermark preview"
      preview={
        <>
          <canvas
            ref={canvasRef}
            aria-label="Photo with watermark. Drag to move the watermark."
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              placeAt(e);
            }}
            onPointerMove={(e) => {
              if (e.buttons > 0) placeAt(e);
            }}
            className="mx-auto max-h-[60vh] max-w-full cursor-move touch-none rounded-lg"
          />
          <p className="mt-2 text-center text-xs text-slate-500">Tap or drag on the photo to place the watermark</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2.5">
            <PickButtons secondary camera accept={IMAGE_ACCEPT} label="Change Photo" inputLabel="Photo to watermark" onFiles={([file]) => void open(file, setBase)} />
          </div>
        </>
      }
    >
      <Choice label="Watermark" value={mark.kind} onChange={(kind) => update({kind})} options={[{id: 'text', label: 'Text'}, {id: 'logo', label: 'Logo'}]} />
      {mark.kind === 'text' ? (
        <div className="grid grid-cols-[1fr_auto] items-end gap-2.5">
          <Field label="Text">
            <input value={mark.text} onChange={(e) => update({text: e.target.value})} className={TEXT_INPUT} />
          </Field>
          <Field label="Colour">
            <input type="color" value={mark.color} onChange={(e) => update({color: e.target.value})} className="h-11 w-14 rounded-lg border border-slate-300 bg-white p-1" />
          </Field>
        </div>
      ) : (
        <PickButtons secondary accept={IMAGE_ACCEPT} label={logo ? 'Change Logo' : 'Choose Logo'} inputLabel="Logo image" onFiles={([file]) => void open(file, setLogo)} />
      )}
      <Slider label="Size" value={Math.round(mark.size * 100)} min={5} max={100} display={`${Math.round(mark.size * 100)}%`} onChange={(v) => update({size: v / 100})} />
      <Slider label="Opacity" value={Math.round(mark.opacity * 100)} min={5} max={100} display={`${Math.round(mark.opacity * 100)}%`} onChange={(v) => update({opacity: v / 100})} />
      <Slider label="Rotate" value={mark.rotation} min={-90} max={90} display={`${mark.rotation}°`} onChange={(rotation) => update({rotation})} />
      <Choice label="Repeat" value={mark.repeat} onChange={(repeat) => update({repeat})} options={[{id: 'once', label: 'Once'}, {id: 'tile', label: 'Whole photo'}]} />
      <ResultActions
        label={`Save ${extension.toUpperCase()}`}
        extension={extension}
        getFiles={createImage}
        version={JSON.stringify([base.asset.id, logo?.asset.id, mark])}
        onToast={onToast}
      />
    </ToolWorkspace>
  );
}
