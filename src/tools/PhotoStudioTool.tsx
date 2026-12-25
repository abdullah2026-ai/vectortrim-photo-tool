import {ImagePlus, WandSparkles} from 'lucide-react';
import {useEffect, useState} from 'react';
import {editPhoto, IMAGE_PRICES, type ImageSize, type PhotoEdit} from '../ai/aiClient';
import {useAiKeys} from '../ai/aiKeys';
import {AiStart} from '../ai/AiParts';
import {countImage} from '../ai/aiUsage';
import {prepareImage} from '../ai/prepareMedia';
import {useAiTask} from '../ai/useAiTask';
import {IMAGE_ACCEPT, PickButtons} from '../components/FilePicker';
import {ResultActions} from '../components/ResultActions';
import {Choice, Field, TEXT_INPUT, ToolWorkspace} from '../components/ToolUi';
import type {LoadedImageAsset} from '../types/editor';
import {toFile} from '../utils/fileOutput';
import type {ToolProps} from './registry';
import {useOneImage} from './useOneImage';

const EDITS: Record<PhotoEdit, {label: string; second: string; optional?: boolean}> = {
  face: {label: 'Face', second: 'Face photo'},
  outfit: {label: 'Outfit', second: 'Clothes photo'},
  background: {label: 'Background', second: 'Background photo', optional: true},
  custom: {label: 'My own words', second: 'Second photo', optional: true},
};
const EDIT_OPTIONS = (Object.keys(EDITS) as PhotoEdit[]).map((id) => ({id, label: EDITS[id].label}));
const SIZE_OPTIONS = (Object.keys(IMAGE_PRICES) as ImageSize[]).map((id) => ({id, label: `${id} · about $${IMAGE_PRICES[id].toFixed(2)}`}));

function PhotoSlot({label, image, isLoading, onFiles}: {label: string; image?: LoadedImageAsset; isLoading: boolean; onFiles: (files: File[]) => void}) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-3 rounded-xl border border-dashed border-slate-300 p-3 text-center">
      <div className="text-sm font-medium text-slate-900">{label}</div>
      <div className="flex h-44 w-full items-center justify-center sm:h-56">
        {image ? (
          <img src={image.previewUrl} alt={label} className="max-h-full max-w-full rounded-lg object-contain" />
        ) : (
          <ImagePlus className="h-10 w-10 text-slate-400" aria-hidden="true" />
        )}
      </div>
      <PickButtons secondary accept={IMAGE_ACCEPT} label={isLoading ? 'Opening...' : image ? 'Change' : 'Choose'} inputLabel={`Choose: ${label}`} disabled={isLoading} onFiles={onFiles} />
    </div>
  );
}

export default function PhotoStudioTool({onToast}: ToolProps) {
  const {gemini} = useAiKeys();
  const {busy, error, run, cancel} = useAiTask();
  const [edit, setEdit] = useState<PhotoEdit>('face');
  const [size, setSize] = useState<ImageSize>('1K');
  const [note, setNote] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [result, setResult] = useState<{blob: Blob; url: string} | null>(null);
  const main = useOneImage(false, onToast, cancel);
  const second = useOneImage(false, onToast, cancel);
  const {second: secondLabel, optional} = EDITS[edit];

  useEffect(() => () => void (result && URL.revokeObjectURL(result.url)), [result]);

  const missing = !main.image
    ? 'Choose the main photo first.'
    : !second.image && !optional
      ? `Choose the ${secondLabel.toLowerCase()} too.`
      : !second.image && !note.trim()
        ? 'Add a second photo or write what you want.'
        : !agreed
          ? 'Tick the box above first.'
          : '';

  const start = () => {
    const {image} = main;
    if (!image || missing) return;
    void run(
      'Making the photo...',
      async (signal) => {
        const photos = [await prepareImage(image), ...(second.image ? [await prepareImage(second.image)] : [])];
        return editPhoto(photos, {edit, note, size, ratio: image.naturalWidth / image.naturalHeight}, signal);
      },
      (blob) => {
        countImage(IMAGE_PRICES[size]);
        setResult({blob, url: URL.createObjectURL(blob)});
      },
    );
  };
  const extension = result?.blob.type === 'image/jpeg' ? 'jpg' : 'png';

  return (
    <ToolWorkspace
      label="AI Photo Studio"
      preview={
        <>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">AI Photo Studio</h1>
          <p className="mt-1 mb-4 text-sm text-slate-600">Change the face, outfit or background of a model photo with Gemini.</p>
          <div className="grid grid-cols-2 gap-3">
            <PhotoSlot label="Main photo" {...main} onFiles={main.open} />
            <PhotoSlot label={optional ? `${secondLabel} (optional)` : secondLabel} {...second} onFiles={second.open} />
          </div>
          {result && (
            <div className="mt-5 space-y-3 border-t border-slate-200 pt-5">
              <img src={result.url} alt="Result" className="mx-auto max-h-[70vh] max-w-full rounded-lg border border-slate-200" />
              <ResultActions
                label={`Save ${extension.toUpperCase()}`}
                extension={extension}
                getFiles={async () => [toFile(result.blob, `${main.image?.baseName ?? 'photo'}-${edit}`, extension)]}
                version={result.url}
                onToast={onToast}
              />
            </div>
          )}
        </>
      }
    >
      <Choice label="Change" value={edit} onChange={setEdit} options={EDIT_OPTIONS} />
      <Field label={edit === 'custom' ? 'What should change?' : 'Extra wishes (optional)'}>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          maxLength={1000}
          placeholder={edit === 'background' ? 'Plain grey studio with soft light' : 'Soft studio light, keep the hair'}
          className={`${TEXT_INPUT} h-auto resize-y py-2.5`}
        />
      </Field>
      <Choice label="Size" value={size} onChange={setSize} options={SIZE_OPTIONS} />
      <label className="flex min-h-11 cursor-pointer items-start gap-3 text-left text-sm text-slate-700">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" />
        <span>Everyone in these photos is an adult and has agreed to this.</span>
      </label>
      <AiStart
        provider={gemini ? 'gemini' : null}
        canChoose={false}
        onProviderChange={() => {}}
        paid
        missing={missing}
        icon={WandSparkles}
        label={result ? 'Make it again' : 'Make photo'}
        sends="photos are"
        busy={busy}
        error={error}
        onStart={start}
        onCancel={cancel}
      />
    </ToolWorkspace>
  );
}
