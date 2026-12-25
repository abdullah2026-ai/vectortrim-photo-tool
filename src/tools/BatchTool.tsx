import {Images, Trash2} from 'lucide-react';
import {useState} from 'react';
import {FileDropzone, IMAGE_ACCEPT, PickButtons} from '../components/FilePicker';
import {ResultActions} from '../components/ResultActions';
import {Choice, ICON_BUTTON, Slider, ToolWorkspace} from '../components/ToolUi';
import {convertWholeImage} from '../utils/exportDispatcher';
import {toFile} from '../utils/fileOutput';
import {formatBytes} from '../utils/formatters';
import {buildZip} from '../utils/zipWriter';
import type {ToolProps} from './registry';
import {useImageList} from './useImageList';

type Format = 'jpg' | 'webp' | 'png';
type MaxSide = '0' | '2048' | '1280' | '800';

const PICK = {accept: IMAGE_ACCEPT, inputLabel: 'Add photos to convert', multiple: true};

export default function BatchTool({onToast}: ToolProps) {
  const {images, isLoading, add, remove, clear} = useImageList(onToast);
  const [format, setFormat] = useState<Format>('jpg');
  const [quality, setQuality] = useState(80);
  const [maxSide, setMaxSide] = useState<MaxSide>('2048');
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{version: string; files: File[]} | null>(null);

  if (images.length === 0) {
    return (
      <FileDropzone
        {...PICK}
        icon={Images}
        title="Drop many photos at once"
        description="Shrink or convert them all with one setting, then save them as one ZIP or share them."
        label={isLoading ? 'Loading...' : 'Choose Photos'}
        disabled={isLoading}
        onFiles={(files) => void add(files)}
        hint={<span>JPG, PNG, WebP, SVG · works offline</span>}
      />
    );
  }

  const version = JSON.stringify([images.map((image) => image.id), format, quality, maxSide]);
  const done = result?.version === version ? result.files : null;
  const total = (files: Array<{size: number}>) => files.reduce((sum, file) => sum + file.size, 0);
  const originalBytes = images.reduce((sum, image) => sum + image.fileSize, 0);

  const convertAll = async () => {
    if (done) return done;
    const files: File[] = [];
    const used = new Set<string>();
    try {
      for (const image of images) {
        setProgress(files.length + 1);
        const {blob} = await convertWholeImage(image, format, quality, Number(maxSide) || undefined);
        let name = image.baseName;
        for (let n = 2; used.has(name); n++) name = `${image.baseName}-${n}`;
        used.add(name);
        files.push(toFile(blob, name, format));
      }
    } finally {
      setProgress(0);
    }
    setResult({version, files});
    return files;
  };

  return (
    <ToolWorkspace
      label="Photos"
      preview={
        <>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
            {images.map((image, i) => (
              <li key={image.id} className="relative rounded-lg border border-slate-200 p-1.5">
                <img src={image.previewUrl} alt={image.originalName} className="aspect-square w-full rounded-md bg-slate-100 object-contain" />
                <p className="mt-1 truncate font-mono text-[11px] text-slate-500">
                  {formatBytes(image.fileSize)}
                  {done && ` → ${formatBytes(done[i].size)}`}
                </p>
                <button type="button" aria-label={`Remove ${image.originalName}`} onClick={() => remove(image.id)} className={`absolute right-1 top-1 ${ICON_BUTTON}`}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <PickButtons {...PICK} secondary label={isLoading ? 'Loading...' : 'Add Photos'} disabled={isLoading} onFiles={(files) => void add(files)} />
          </div>
        </>
      }
    >
      <Choice label="Format" value={format} onChange={setFormat} options={[{id: 'jpg', label: 'JPG'}, {id: 'webp', label: 'WebP'}, {id: 'png', label: 'PNG'}]} />
      {format !== 'png' && <Slider label="Quality" value={quality} min={30} max={100} display={`${quality}%`} onChange={setQuality} />}
      <Choice
        label="Longest side"
        value={maxSide}
        onChange={setMaxSide}
        options={[{id: '0', label: 'Original'}, {id: '2048', label: '2048'}, {id: '1280', label: '1280'}, {id: '800', label: '800'}]}
      />
      <p role="status" className="font-mono text-xs text-slate-600">
        {progress > 0
          ? `Converting ${progress} of ${images.length}...`
          : `${images.length} photos · ${formatBytes(originalBytes)}${done ? ` → ${formatBytes(total(done))}` : ''}`}
      </p>
      <ResultActions
        label={images.length > 1 ? 'Save ZIP' : 'Save photo'}
        extension={format}
        getFiles={convertAll}
        getDownload={async () => {
          const files = await convertAll();
          return files.length > 1 ? toFile(await buildZip(files), 'vectortrim-photos', 'zip') : files[0];
        }}
        version={version}
        onToast={onToast}
        disabled={isLoading || progress > 0}
      />
      <button type="button" onClick={clear} className="min-h-[44px] text-xs font-medium text-slate-600 underline">
        Remove all
      </button>
    </ToolWorkspace>
  );
}
