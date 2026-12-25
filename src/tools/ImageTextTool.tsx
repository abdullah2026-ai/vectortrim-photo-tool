import {ScanText} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {type AiText, readImageText} from '../ai/aiClient';
import {useAiProvider} from '../ai/aiKeys';
import {AiStart, AiTextResult} from '../ai/AiParts';
import {prepareImage} from '../ai/prepareMedia';
import {useAiTask} from '../ai/useAiTask';
import {FileDropzone, IMAGE_ACCEPT, PickButtons} from '../components/FilePicker';
import {ToolWorkspace} from '../components/ToolUi';
import type {ToolProps} from './registry';
import {useImageList} from './useImageList';

export default function ImageTextTool({active, onToast}: ToolProps) {
  const {provider, setProvider, canChoose} = useAiProvider('gemini');
  const {busy, error, run, cancel} = useAiTask();
  const {images, isLoading, add, clear} = useImageList(onToast);
  const [result, setResult] = useState<{id: number; text: string} | null>(null);
  const image = images[0];

  const open = useCallback(
    (files: File[]) => {
      cancel();
      setResult(null);
      clear();
      void add(files.slice(0, 1));
    },
    [add, cancel, clear],
  );

  // Paste a screenshot straight in
  useEffect(() => {
    if (!active) return;
    const onPaste = (e: ClipboardEvent) => {
      const file = Array.from(e.clipboardData?.files ?? []).find((item) => item.type.startsWith('image/'));
      if (!file) return;
      e.preventDefault();
      open([file]);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [active, open]);

  const start = () => {
    if (!image || !provider) return;
    void run<AiText>(
      'Reading the image...',
      async (signal) => readImageText(provider, await prepareImage(image), signal),
      ({text, truncated}) => {
        setResult(text ? {id: Date.now(), text} : null);
        if (!text) onToast('info', 'No text was found.');
        else if (truncated) onToast('info', 'Too long: the end is missing.');
      },
    );
  };

  if (!image) {
    return (
      <FileDropzone
        icon={ScanText}
        title="Image to Text"
        description="Copy the text out of a screenshot, receipt or note, then translate or summarize it. You can also paste an image."
        hint="Uses AI: the image is sent to Gemini or Groq, only when you press the button"
        accept={IMAGE_ACCEPT}
        label={isLoading ? 'Opening...' : 'Choose image'}
        inputLabel="Choose an image"
        onFiles={open}
        disabled={isLoading}
        camera
      />
    );
  }

  return (
    <ToolWorkspace
      label="Image to Text"
      preview={
        <>
          <img src={image.previewUrl} alt={image.originalName} className="mx-auto max-h-[50vh] max-w-full rounded-lg border border-slate-200 object-contain" />
          {result && (
            <AiTextResult
              key={result.id}
              text={result.text}
              onChange={(text) => setResult({...result, text})}
              provider={provider}
              filename={`${image.baseName}-text`}
              onToast={onToast}
            />
          )}
        </>
      }
    >
      <AiStart
        provider={provider}
        canChoose={canChoose}
        onProviderChange={setProvider}
        icon={ScanText}
        label={result ? 'Get text again' : 'Get text'}
        sends="image"
        busy={busy}
        error={error}
        onStart={start}
        onCancel={cancel}
      />
      <div className="flex flex-wrap gap-2.5">
        <PickButtons secondary camera accept={IMAGE_ACCEPT} label="Choose another" inputLabel="Choose another image" onFiles={open} />
      </div>
    </ToolWorkspace>
  );
}
