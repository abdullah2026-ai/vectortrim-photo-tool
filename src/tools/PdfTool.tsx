import {ArrowDown, ArrowUp, FileText, Trash2} from 'lucide-react';
import {useState} from 'react';
import {FileDropzone, IMAGE_ACCEPT, PickButtons} from '../components/FilePicker';
import {ResultActions} from '../components/ResultActions';
import {Choice, Field, ICON_BUTTON, TEXT_INPUT, ToolWorkspace} from '../components/ToolUi';
import {convertWholeImage} from '../utils/exportDispatcher';
import {toFile} from '../utils/fileOutput';
import {buildPdf, type PdfPage} from '../utils/pdfWriter';
import type {ToolProps} from './registry';
import {useImageList} from './useImageList';

type Layout = 'a4' | 'fit';
/** About 200 dots per inch on A4: sharp in print, still small */
const MAX_PAGE_SIDE = 2200;

const PICK = {accept: IMAGE_ACCEPT, inputLabel: 'Add photos to the PDF', multiple: true, camera: true};

export default function PdfTool({onToast}: ToolProps) {
  const {images, isLoading, add, remove, clear, move} = useImageList(onToast);
  const [layout, setLayout] = useState<Layout>('a4');
  const [name, setName] = useState('photos');

  if (images.length === 0) {
    return (
      <FileDropzone
        {...PICK}
        icon={FileText}
        title="Drop photos to make a PDF"
        description="Each photo becomes one page. On a phone, take photos of paper pages to scan them."
        label={isLoading ? 'Loading...' : 'Choose Photos'}
        disabled={isLoading}
        onFiles={(files) => void add(files)}
        hint={<span>JPG, PNG, WebP, SVG · works offline</span>}
      />
    );
  }

  const createPdf = async () => {
    const pages: PdfPage[] = [];
    for (const image of images) {
      const {blob, width, height} = await convertWholeImage(image, 'jpg', 85, MAX_PAGE_SIDE);
      pages.push({jpeg: new Uint8Array(await blob.arrayBuffer()), width, height});
    }
    return [toFile(buildPdf(pages, layout), name, 'pdf')];
  };

  return (
    <ToolWorkspace
      label="PDF pages"
      preview={
        <>
          <ol className="space-y-2">
            {images.map((image, i) => (
              <li key={image.id} className="flex items-center gap-2.5 rounded-lg border border-slate-200 p-2">
                <span className="w-5 text-center font-mono text-xs text-slate-500">{i + 1}</span>
                <img src={image.previewUrl} alt="" className="h-14 w-14 shrink-0 rounded-md bg-slate-100 object-contain" />
                <span className="min-w-0 flex-1 truncate text-xs text-slate-700">{image.originalName}</span>
                <button type="button" aria-label={`Move page ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)} className={ICON_BUTTON}>
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
                <button type="button" aria-label={`Move page ${i + 1} down`} disabled={i === images.length - 1} onClick={() => move(i, 1)} className={ICON_BUTTON}>
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </button>
                <button type="button" aria-label={`Remove page ${i + 1}`} onClick={() => remove(image.id)} className={ICON_BUTTON}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ol>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <PickButtons {...PICK} secondary label={isLoading ? 'Loading...' : 'Add Photos'} disabled={isLoading} onFiles={(files) => void add(files)} />
          </div>
        </>
      }
    >
      <Choice label="Page" value={layout} onChange={setLayout} options={[{id: 'a4', label: 'A4 paper'}, {id: 'fit', label: 'Same as photo'}]} />
      <Field label="File name">
        <input value={name} onChange={(e) => setName(e.target.value)} className={TEXT_INPUT} />
      </Field>
      <ResultActions
        label={`Save PDF (${images.length})`}
        extension="pdf"
        getFiles={createPdf}
        version={JSON.stringify([images.map((image) => image.id), layout, name])}
        onToast={onToast}
        disabled={isLoading}
      />
      <button type="button" onClick={clear} className="min-h-[44px] text-xs font-medium text-slate-600 underline">
        Remove all
      </button>
    </ToolWorkspace>
  );
}
