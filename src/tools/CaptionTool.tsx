import {Copy, MessageSquareQuote} from 'lucide-react';
import {useState} from 'react';
import {
  type Caption,
  type CaptionLanguage,
  type CaptionMood,
  type CaptionOptions,
  type CaptionPlatform,
  type CaptionPurpose,
  writeCaptions,
} from '../ai/aiClient';
import {useAiProvider} from '../ai/aiKeys';
import {AiStart} from '../ai/AiParts';
import {prepareImage} from '../ai/prepareMedia';
import {useAiTask} from '../ai/useAiTask';
import {SECONDARY_BUTTON} from '../components/buttonStyles';
import {FileDropzone, IMAGE_ACCEPT, PickButtons} from '../components/FilePicker';
import {Choice, Field, TEXT_INPUT, ToolWorkspace} from '../components/ToolUi';
import type {ToolProps} from './registry';
import {useOneImage} from './useOneImage';

const MOODS: ReadonlyArray<{id: CaptionMood; label: string}> = [
  {id: 'auto', label: 'Match the photo'},
  {id: 'random', label: 'Random'},
  {id: 'funny', label: 'Funny'},
  {id: 'emotional', label: 'Emotional'},
  {id: 'romantic', label: 'Romantic'},
  {id: 'attitude', label: 'Attitude'},
  {id: 'poetic', label: 'Poetic'},
  {id: 'inspiring', label: 'Inspiring'},
  {id: 'story', label: 'Story'},
  {id: 'short', label: 'Very short'},
];
const LANGUAGES: ReadonlyArray<{id: CaptionLanguage; label: string}> = [
  {id: 'bn', label: 'Bangla'},
  {id: 'banglish', label: 'Banglish'},
  {id: 'en', label: 'English'},
];
const PURPOSES: ReadonlyArray<{id: CaptionPurpose; label: string}> = [
  {id: 'personal', label: 'Personal'},
  {id: 'content', label: 'Content / page'},
];
const PLATFORMS: ReadonlyArray<{id: CaptionPlatform; label: string}> = [
  {id: 'facebook', label: 'Facebook'},
  {id: 'instagram', label: 'Instagram'},
];

export default function CaptionTool({active, onToast}: ToolProps) {
  const {provider, setProvider, canChoose} = useAiProvider('gemini');
  const {busy, error, run, cancel} = useAiTask();
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [options, setOptions] = useState<CaptionOptions>({mood: 'auto', language: 'bn', purpose: 'personal', platform: 'facebook', note: ''});
  const update = (change: Partial<CaptionOptions>) => setOptions((prev) => ({...prev, ...change}));
  const {image, isLoading, open} = useOneImage(active, onToast, () => {
    cancel();
    setCaptions([]);
  });

  const start = () => {
    if (!image || !provider) return;
    void run(
      'Writing captions...',
      async (signal) => writeCaptions(provider, await prepareImage(image), options, captions.map(({text}) => text), signal),
      setCaptions,
    );
  };
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onToast('success', 'Copied');
    } catch {
      onToast('error', 'Could not copy. Select the text and copy it.');
    }
  };

  if (!image) {
    return (
      <FileDropzone
        icon={MessageSquareQuote}
        title="Caption Maker"
        description="Add a photo and get six captions of different kinds that fit its mood. You can also paste a photo."
        hint="Uses AI: the photo is sent to Gemini or Groq, only when you press the button"
        accept={IMAGE_ACCEPT}
        label={isLoading ? 'Opening...' : 'Choose photo'}
        inputLabel="Choose a photo"
        onFiles={open}
        disabled={isLoading}
        camera
      />
    );
  }

  return (
    <ToolWorkspace
      label="Captions"
      preview={
        <>
          <img src={image.previewUrl} alt={image.originalName} className="mx-auto max-h-[40vh] max-w-full rounded-lg border border-slate-200 object-contain" />
          {captions.length > 0 && (
            <ul className="mt-4 space-y-3">
              {captions.map(({style, text, hashtags}, i) => (
                <li key={i} className="rounded-xl border border-slate-200 p-4 text-left">
                  <div className="text-xs font-semibold text-indigo-600">{style}</div>
                  <p className="mt-1.5 whitespace-pre-wrap text-base leading-relaxed text-slate-900">{text}</p>
                  {hashtags && <p className="mt-2 text-sm break-words text-slate-600">{hashtags}</p>}
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    <button type="button" onClick={() => void copy(text)} className={SECONDARY_BUTTON}>
                      <Copy className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                      <span>Copy</span>
                    </button>
                    {hashtags && (
                      <button type="button" onClick={() => void copy(`${text}\n\n${hashtags}`)} className={SECONDARY_BUTTON}>
                        <span>With hashtags</span>
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      }
    >
      <Choice label="Kind" value={options.mood} onChange={(mood) => update({mood})} options={MOODS} />
      <Choice label="Language" value={options.language} onChange={(language) => update({language})} options={LANGUAGES} />
      <Choice label="For" value={options.purpose} onChange={(purpose) => update({purpose})} options={PURPOSES} />
      <Choice label="Where" value={options.platform} onChange={(platform) => update({platform})} options={PLATFORMS} />
      <Field label="Anything it should know (optional)">
        <textarea
          value={options.note}
          onChange={(e) => update({note: e.target.value})}
          rows={2}
          maxLength={400}
          placeholder="Eid with my brothers, or: new T-shirt, 20% off"
          className={`${TEXT_INPUT} h-auto resize-y py-2.5`}
        />
      </Field>
      <AiStart
        provider={provider}
        canChoose={canChoose}
        onProviderChange={setProvider}
        icon={MessageSquareQuote}
        label={captions.length ? 'Write six new ones' : 'Write captions'}
        sends="photo"
        busy={busy}
        error={error}
        onStart={start}
        onCancel={cancel}
      />
      <PickButtons secondary camera accept={IMAGE_ACCEPT} label="Choose another" inputLabel="Choose another photo" onFiles={open} />
    </ToolWorkspace>
  );
}
