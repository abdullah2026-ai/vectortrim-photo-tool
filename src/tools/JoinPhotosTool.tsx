import {ArrowLeftRight, SquareSplitHorizontal} from 'lucide-react';
import type React from 'react';
import {useEffect, useRef, useState} from 'react';
import {SECONDARY_BUTTON} from '../components/buttonStyles';
import {FileDropzone, IMAGE_ACCEPT, PickButtons} from '../components/FilePicker';
import {ResultActions} from '../components/ResultActions';
import {Choice, Field, Slider, ToolWorkspace} from '../components/ToolUi';
import type {LoadedImageAsset} from '../types/editor';
import {loadImageFile} from '../utils/fileLoader';
import {toFile} from '../utils/fileOutput';
import {canvasToBlob, loadHtmlImage} from '../utils/rasterProcessor';
import type {ToolProps} from './registry';

interface Photo {
  asset: LoadedImageAsset;
  element: HTMLImageElement;
  zoom: number;
  /** How far the photo was dragged, as a share of the result's width and height */
  dx: number;
  dy: number;
}

interface JoinSettings {
  style: 'half' | 'whole';
  direction: 'row' | 'column';
  /** Width of the line between the photos, as a percentage of the result */
  gap: number;
  color: string;
}

const PREVIEW_SIDE = 1400;
const MAX_SIDE = 4000;
const size = ({asset}: Photo) => ({w: asset.naturalWidth, h: asset.naturalHeight});
const between = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function resultSize([first, second]: Photo[], {style, direction}: JoinSettings) {
  const a = size(first);
  if (style === 'half') return a;
  const b = size(second);
  // The second photo is scaled to the height (or width) of the first
  return direction === 'row' ? {w: a.w + (b.w * a.h) / b.h, h: a.h} : {w: a.w, h: a.h + (b.h * a.w) / b.w};
}

/** Where a photo sits in "Half of each": it fills the whole result, but may move as long as it covers its own half. */
function placeInHalf(photo: Photo, index: number, direction: JoinSettings['direction'], W: number, H: number) {
  const {w, h} = size(photo);
  const scale = Math.max(W / w, H / h) * photo.zoom;
  const width = w * scale;
  const height = h * scale;
  const row = direction === 'row';
  const area = {
    x: row && index === 1 ? W / 2 : 0,
    y: !row && index === 1 ? H / 2 : 0,
    w: row ? W / 2 : W,
    h: row ? H : H / 2,
  };
  const x = between((W - width) / 2 + photo.dx * W, area.x + area.w - width, area.x);
  const y = between((H - height) / 2 + photo.dy * H, area.y + area.h - height, area.y);
  return {area, x, y, width, height};
}

function drawJoined(canvas: HTMLCanvasElement, photos: Photo[], settings: JoinSettings, maxSide: number) {
  const full = resultSize(photos, settings);
  const scale = Math.min(1, maxSide / Math.max(full.w, full.h));
  const row = settings.direction === 'row';
  const line = Math.round((Math.min(full.w, full.h) * scale * settings.gap) / 100);
  const whole = settings.style === 'whole';
  const W = Math.max(2, Math.round(full.w * scale));
  const H = Math.max(2, Math.round(full.h * scale));
  canvas.width = W + (whole && row ? line : 0);
  canvas.height = H + (whole && !row ? line : 0);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser could not open a drawing canvas.');
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = settings.color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (whole) {
    const a = size(photos[0]);
    const cut = Math.round((row ? a.w : a.h) * scale);
    ctx.drawImage(photos[0].element, 0, 0, row ? cut : W, row ? H : cut);
    if (row) ctx.drawImage(photos[1].element, cut + line, 0, W - cut, H);
    else ctx.drawImage(photos[1].element, 0, cut + line, W, H - cut);
    return;
  }
  photos.forEach((photo, i) => {
    const {area, x, y, width, height} = placeInHalf(photo, i, settings.direction, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(area.x, area.y, area.w, area.h);
    ctx.clip();
    ctx.drawImage(photo.element, x, y, width, height);
    ctx.restore();
  });
  if (row) ctx.fillRect((W - line) / 2, 0, line, H);
  else ctx.fillRect(0, (H - line) / 2, W, line);
}

export default function JoinPhotosTool({onToast}: ToolProps) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [settings, setSettings] = useState<JoinSettings>({style: 'half', direction: 'row', gap: 0, color: '#ffffff'});
  const [isLoading, setIsLoading] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{index: number; x: number; y: number} | null>(null);
  const photosRef = useRef(photos);
  photosRef.current = photos;
  const update = (change: Partial<JoinSettings>) => setSettings((prev) => ({...prev, ...change}));
  const updatePhoto = (index: number, change: (photo: Photo) => Partial<Photo>) =>
    setPhotos((prev) => prev.map((photo, i) => (i === index ? {...photo, ...change(photo)} : photo)));

  useEffect(() => () => photosRef.current.forEach(({asset}) => URL.revokeObjectURL(asset.previewUrl)), []);
  useEffect(() => {
    if (photos.length === 2 && canvasRef.current) drawJoined(canvasRef.current, photos, settings, PREVIEW_SIDE);
  }, [photos, settings]);

  const load = async (files: File[]): Promise<Photo[]> => {
    setIsLoading(true);
    const loaded: Photo[] = [];
    for (const file of files) {
      try {
        const asset = await loadImageFile(file);
        loaded.push({asset, element: await loadHtmlImage(asset.previewUrl), zoom: 1, dx: 0, dy: 0});
      } catch (err) {
        onToast('error', err instanceof Error ? err.message : 'Could not open that image.');
      }
    }
    setIsLoading(false);
    return loaded;
  };

  const add = async (files: File[]) => {
    const loaded = await load(files.slice(0, 2 - photos.length));
    setPhotos((prev) => [...prev, ...loaded].slice(0, 2));
  };
  const replace = async (index: number, file: File) => {
    const [next] = await load([file]);
    if (!next) return;
    URL.revokeObjectURL(photos[index].asset.previewUrl);
    setPhotos((prev) => prev.map((photo, i) => (i === index ? next : photo)));
  };

  if (photos.length < 2) {
    const first = photos[0];
    return (
      <FileDropzone
        icon={SquareSplitHorizontal}
        title={first ? 'Now choose the second photo' : 'Join two photos'}
        description={first ? `First photo: ${first.asset.originalName}` : 'Put half of one photo next to half of another, or join two whole photos.'}
        accept={IMAGE_ACCEPT}
        label={isLoading ? 'Loading...' : first ? 'Choose second photo' : 'Choose two photos'}
        inputLabel="Photos to join"
        multiple
        camera
        disabled={isLoading}
        onFiles={(files) => void add(files)}
        hint={<span>JPG, PNG, WebP, SVG · works offline</span>}
      />
    );
  }

  const isHalf = settings.style === 'half';
  const names = settings.direction === 'row' ? ['Left', 'Right'] : ['Top', 'Bottom'];

  const pointOf = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return {x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height};
  };
  const onDrag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || !isHalf) return;
    const point = pointOf(e);
    const {w: W, h: H} = resultSize(photos, settings);
    const moveX = point.x - drag.x;
    const moveY = point.y - drag.y;
    dragRef.current = {index: drag.index, ...point};
    updatePhoto(drag.index, (photo) => {
      const moved = {...photo, dx: photo.dx + moveX, dy: photo.dy + moveY};
      // Store where the photo really ended up, so dragging back responds at once
      const {x, y, width, height} = placeInHalf(moved, drag.index, settings.direction, W, H);
      return {dx: (x - (W - width) / 2) / W, dy: (y - (H - height) / 2) / H};
    });
  };

  const createImage = async () => {
    const canvas = document.createElement('canvas');
    drawJoined(canvas, photos, settings, MAX_SIDE);
    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.92);
    canvas.width = canvas.height = 0;
    return [toFile(blob, `${photos[0].asset.baseName}-joined`, 'jpg')];
  };

  return (
    <ToolWorkspace
      label="Joined photo"
      preview={
        <>
          <canvas
            ref={canvasRef}
            aria-label="Joined photo"
            onPointerDown={(e) => {
              if (!isHalf) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              const point = pointOf(e);
              dragRef.current = {index: (settings.direction === 'row' ? point.x : point.y) < 0.5 ? 0 : 1, ...point};
            }}
            onPointerMove={onDrag}
            onLostPointerCapture={() => {
              dragRef.current = null;
            }}
            className={`mx-auto max-h-[60vh] max-w-full rounded-lg ${isHalf ? 'cursor-move touch-none' : ''}`}
          />
          {isHalf && <p className="mt-2 text-center text-xs text-slate-500">Drag each half to choose which part shows</p>}
          <div className="mt-3 flex flex-wrap justify-center gap-2.5">
            {names.map((label, i) => (
              <PickButtons key={i} secondary accept={IMAGE_ACCEPT} label={`Change ${label}`} inputLabel={`Change ${label} photo`} disabled={isLoading} onFiles={([file]) => void replace(i, file)} />
            ))}
            <button type="button" onClick={() => setPhotos(([a, b]) => [b, a].map((photo) => ({...photo, dx: 0, dy: 0})))} className={SECONDARY_BUTTON}>
              <ArrowLeftRight className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              <span>Swap</span>
            </button>
          </div>
        </>
      }
    >
      <Choice label="Style" value={settings.style} onChange={(style) => update({style})} options={[{id: 'half', label: 'Half of each'}, {id: 'whole', label: 'Whole photos'}]} />
      <Choice label="Place" value={settings.direction} onChange={(direction) => update({direction})} options={[{id: 'row', label: 'Side by side'}, {id: 'column', label: 'Top and bottom'}]} />
      {isHalf &&
        photos.map((photo, i) => (
          <Slider key={i} label={`Zoom ${names[i]}`} value={photo.zoom} min={1} max={4} step={0.05} display={`${photo.zoom.toFixed(2)}x`} onChange={(zoom) => updatePhoto(i, () => ({zoom}))} />
        ))}
      <Slider label="Line between" value={settings.gap} min={0} max={8} step={0.5} display={settings.gap ? `${settings.gap}%` : 'None'} onChange={(gap) => update({gap})} />
      {settings.gap > 0 && (
        <Field label="Line colour">
          <input type="color" value={settings.color} onChange={(e) => update({color: e.target.value})} className="h-11 w-14 rounded-lg border border-slate-300 bg-white p-1" />
        </Field>
      )}
      <ResultActions
        label="Save JPG"
        extension="jpg"
        getFiles={createImage}
        version={JSON.stringify([photos.map(({asset, zoom, dx, dy}) => [asset.id, zoom, dx, dy]), settings])}
        onToast={onToast}
        disabled={isLoading}
      />
    </ToolWorkspace>
  );
}
