import {ArrowLeft, ArrowRight, RotateCw, ScanLine, Trash2} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {SECONDARY_BUTTON} from '../components/buttonStyles';
import {CornerEditor} from '../components/CornerEditor';
import {FileDropzone, IMAGE_ACCEPT, PickButtons} from '../components/FilePicker';
import {ResultActions} from '../components/ResultActions';
import {Choice, Field, ICON_BUTTON, TEXT_INPUT, ToolWorkspace} from '../components/ToolUi';
import {DEFAULT_SCAN, renderScan, type ScanSettings} from '../utils/documentScan';
import {toFile} from '../utils/fileOutput';
import {buildPdf, type PdfPage} from '../utils/pdfWriter';
import {canvasToBlob} from '../utils/rasterProcessor';
import {buildZip} from '../utils/zipWriter';
import type {ToolProps} from './registry';
import {useImageList} from './useImageList';

/** About 200 dots per inch on A4: sharp in print, still small */
const PAGE_SIDE = 2200;
const PREVIEW_SIDE = 1100;

const PICK = {accept: IMAGE_ACCEPT, inputLabel: 'Add photos of pages', multiple: true, camera: true};

export default function ScannerTool({onToast}: ToolProps) {
  const {images, isLoading, add, remove, clear, move} = useImageList(onToast);
  const [settings, setSettings] = useState<Record<string, ScanSettings>>({});
  const [selectedId, setSelectedId] = useState('');
  const [view, setView] = useState<'corners' | 'result'>('corners');
  const [format, setFormat] = useState<'pdf' | 'jpg'>('pdf');
  const [name, setName] = useState('scan');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const index = Math.max(0, images.findIndex((image) => image.id === selectedId));
  const page = images[index];
  const scanOf = (id: string) => settings[id] ?? DEFAULT_SCAN;
  const scan = page ? scanOf(page.id) : DEFAULT_SCAN;
  const update = (change: Partial<ScanSettings>) => {
    if (page) setSettings((prev) => ({...prev, [page.id]: {...(prev[page.id] ?? DEFAULT_SCAN), ...change}}));
  };

  // Go to the first of the pages just added, ready to place its corners
  const firstNew = useRef<number | null>(null);
  const addPages = (files: File[]) => {
    firstNew.current = images.length;
    void add(files);
  };
  useEffect(() => {
    if (firstNew.current === null || images.length <= firstNew.current) return;
    setSelectedId(images[firstNew.current].id);
    setView('corners');
    firstNew.current = null;
  }, [images]);

  useEffect(() => {
    if (view !== 'result' || !page) return;
    let stale = false;
    renderScan(page, scan, PREVIEW_SIDE)
      .then((result) => {
        const canvas = canvasRef.current;
        if (stale || !canvas) return;
        canvas.width = result.width;
        canvas.height = result.height;
        canvas.getContext('2d')?.drawImage(result, 0, 0);
      })
      .catch(() => onToast('error', 'Could not show that page.'));
    return () => {
      stale = true;
    };
  }, [view, page, scan, onToast]);

  if (!page) {
    return (
      <FileDropzone
        {...PICK}
        icon={ScanLine}
        title="Document Scanner"
        description="Take a photo of a paper, mark its four corners, and get a straight, clean page as PDF or JPG."
        label={isLoading ? 'Loading...' : 'Choose Photos'}
        disabled={isLoading}
        onFiles={addPages}
        hint={<span>Many pages in one PDF · works offline · nothing is uploaded</span>}
      />
    );
  }

  const pageJpeg = async (id: string) => {
    const image = images.find((item) => item.id === id)!;
    const canvas = await renderScan(image, scanOf(id), PAGE_SIDE);
    const {width, height} = canvas;
    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.85);
    canvas.width = canvas.height = 0;
    return {blob, width, height};
  };

  const createFiles = async () => {
    const pages: PdfPage[] = [];
    const files: File[] = [];
    for (const [i, {id}] of images.entries()) {
      const {blob, width, height} = await pageJpeg(id);
      if (format === 'jpg') files.push(toFile(blob, images.length > 1 ? `${name}-${i + 1}` : name, 'jpg'));
      else pages.push({jpeg: new Uint8Array(await blob.arrayBuffer()), width, height});
    }
    return format === 'jpg' ? files : [toFile(buildPdf(pages, 'a4'), name, 'pdf')];
  };

  return (
    <ToolWorkspace
      label="Scanned pages"
      preview={
        <>
          <Choice label={`Page ${index + 1} of ${images.length}`} value={view} onChange={setView} options={[{id: 'corners', label: '1. Corners'}, {id: 'result', label: '2. Result'}]} />
          <div className="mt-3 rounded-lg bg-slate-100">
            {view === 'corners' ? (
              <CornerEditor key={page.id} asset={page} corners={scan.corners} onChange={(corners) => update({corners})} />
            ) : (
              <div className="flex justify-center p-3">
                <canvas ref={canvasRef} aria-label="Finished page" className="max-h-[60vh] max-w-full rounded-md shadow-sm" />
              </div>
            )}
          </div>
          <p className="mt-2 text-center text-xs text-slate-500">
            {view === 'corners' ? 'Drag the four circles onto the corners of the paper' : 'This is how the page will be saved'}
          </p>
          <ol className="mt-4 flex gap-2 overflow-x-auto pb-1">
            {images.map((image, i) => (
              <li key={image.id} className="shrink-0">
                <button
                  type="button"
                  aria-label={`Page ${i + 1}`}
                  aria-current={i === index ? 'page' : undefined}
                  onClick={() => setSelectedId(image.id)}
                  className={`relative block h-16 w-14 overflow-hidden rounded-md border-2 bg-slate-100 ${i === index ? 'border-indigo-600' : 'border-slate-200'}`}
                >
                  <img src={image.previewUrl} alt="" className="h-full w-full object-cover" />
                  <span className="absolute bottom-0 right-0 rounded-tl bg-[rgb(15_23_42/0.75)] px-1.5 font-mono text-[11px] text-[#ffffff]">{i + 1}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="mt-3 flex flex-wrap gap-2.5">
            <PickButtons {...PICK} secondary label={isLoading ? 'Loading...' : 'Add Page'} disabled={isLoading} onFiles={addPages} />
          </div>
        </>
      }
    >
      <Choice
        label="Look"
        value={scan.look}
        onChange={(look) => {
          update({look});
          setView('result');
        }}
        options={[{id: 'clean', label: 'Clean'}, {id: 'bw', label: 'Black & white'}, {id: 'photo', label: 'Photo'}]}
      />
      {images.length > 1 && (
        <button
          type="button"
          onClick={() => {
            setSettings((prev) => Object.fromEntries(images.map(({id}) => [id, {...(prev[id] ?? DEFAULT_SCAN), look: scan.look}])));
            onToast('success', 'Same look on every page');
          }}
          className="min-h-[44px] text-xs font-medium text-slate-600 underline"
        >
          Use this look on every page
        </button>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            update({turns: (scan.turns + 1) % 4});
            setView('result');
          }}
          className={SECONDARY_BUTTON}
        >
          <RotateCw className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <span>Turn</span>
        </button>
        <button type="button" aria-label="Move page earlier" disabled={index === 0} onClick={() => { setSelectedId(page.id); move(index, -1); }} className={ICON_BUTTON}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" aria-label="Move page later" disabled={index === images.length - 1} onClick={() => { setSelectedId(page.id); move(index, 1); }} className={ICON_BUTTON}>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" aria-label="Remove page" onClick={() => { setSelectedId((images[index + 1] ?? images[index - 1])?.id ?? ''); remove(page.id); }} className={ICON_BUTTON}>
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <Choice label="Save as" value={format} onChange={setFormat} options={[{id: 'pdf', label: 'PDF'}, {id: 'jpg', label: 'JPG'}]} />
      <Field label="File name">
        <input value={name} onChange={(e) => setName(e.target.value)} className={TEXT_INPUT} />
      </Field>
      <ResultActions
        label={format === 'pdf' ? `Save PDF (${images.length})` : images.length > 1 ? 'Save ZIP' : 'Save JPG'}
        extension={format}
        getFiles={createFiles}
        getDownload={async () => {
          const files = await createFiles();
          return files.length > 1 ? toFile(await buildZip(files), name, 'zip') : files[0];
        }}
        version={JSON.stringify([images.map(({id}) => [id, scanOf(id)]), format, name])}
        onToast={onToast}
        disabled={isLoading}
      />
      <button type="button" onClick={clear} className="min-h-[44px] text-xs font-medium text-slate-600 underline">
        Remove all
      </button>
    </ToolWorkspace>
  );
}
