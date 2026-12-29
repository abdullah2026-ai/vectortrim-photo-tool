import {Captions} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {type SpeechLanguage, transcribe} from '../ai/aiClient';
import {useAiProvider} from '../ai/aiKeys';
import {AiStart, AiTextResult, TextBox} from '../ai/AiParts';
import {prepareAudio} from '../ai/prepareMedia';
import {useAiTask} from '../ai/useAiTask';
import {FileDropzone, PickButtons} from '../components/FilePicker';
import {Choice, ToolWorkspace} from '../components/ToolUi';
import {formatBytes, stripExtension} from '../utils/formatters';
import {toSrt} from '../utils/subtitles';
import type {ToolProps} from './registry';

const ACCEPT = 'audio/*,video/*,.mp3,.m4a,.wav,.ogg,.opus,.flac,.aac,.webm,.mp4,.mov,.mkv';
const LANGUAGES = [
  {id: 'bn', label: 'Bangla'},
  {id: 'en', label: 'English'},
  {id: 'auto', label: 'Detect'},
] as const;

export default function AudioTextTool({active, onToast}: ToolProps) {
  const {provider, setProvider, canChoose} = useAiProvider('groq');
  const {busy, error, run, cancel} = useAiTask();
  const [source, setSource] = useState<{file: File; url: string} | null>(null);
  // Bangla first: automatic detection often takes Bangla for Hindi
  const [language, setLanguage] = useState<SpeechLanguage>('bn');
  const [result, setResult] = useState<{id: number; text: string; srt: string} | null>(null);
  const playerRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => void (source && URL.revokeObjectURL(source.url)), [source]);
  useEffect(() => {
    if (!active) playerRef.current?.pause();
  }, [active]);

  const open = ([file]: File[]) => {
    cancel();
    setResult(null);
    setSource({file, url: URL.createObjectURL(file)});
  };

  const start = () => {
    if (!source || !provider) return;
    void run(
      'Writing the text...',
      async (signal) => transcribe(provider, await prepareAudio(source.file, provider, signal), language, signal),
      ({text, truncated, cues}) => {
        setResult(text ? {id: Date.now(), text, srt: cues?.length ? toSrt(cues) : ''} : null);
        if (!text) onToast('info', 'No speech was found.');
        else if (truncated) onToast('info', 'Too long: the end is missing.');
      },
    );
  };

  if (!source) {
    return (
      <FileDropzone
        icon={Captions}
        title="Audio to Text"
        description="Turn speech into text, then summarize or translate it."
        hint="Uses AI: the sound is sent to Groq or Gemini, only when you press the button"
        accept={ACCEPT}
        label="Choose audio or video"
        inputLabel="Choose an audio or video file"
        onFiles={open}
      />
    );
  }

  return (
    <ToolWorkspace
      label="Audio to Text"
      preview={
        <>
          <p className="mb-3 truncate text-sm font-medium text-slate-900">
            {source.file.name} <span className="font-mono text-xs text-slate-500">{formatBytes(source.file.size)}</span>
          </p>
          <audio ref={playerRef} src={source.url} controls className="w-full" />
          {result && (
            <AiTextResult
              key={result.id}
              text={result.text}
              onChange={(text) => setResult({...result, text})}
              provider={provider}
              filename={`${stripExtension(source.file.name)}-text`}
              onToast={onToast}
            />
          )}
          {result?.srt && (
            <div className="mt-5 border-t border-slate-200 pt-5">
              <TextBox
                label="Subtitles with times (SRT), for CapCut or YouTube"
                value={result.srt}
                filename={stripExtension(source.file.name)}
                extension="srt"
                onChange={(srt) => setResult({...result, srt})}
                onToast={onToast}
              />
            </div>
          )}
        </>
      }
    >
      <Choice label="Spoken language" value={language} onChange={setLanguage} options={LANGUAGES} />
      <AiStart
        provider={provider}
        canChoose={canChoose}
        onProviderChange={setProvider}
        icon={Captions}
        label={result ? 'Get text again' : 'Get text'}
        sends="sound"
        busy={busy}
        error={error}
        onStart={start}
        onCancel={cancel}
      />
      {provider === 'gemini' && <p className="text-xs text-slate-600">Subtitles with times (SRT) come only with Groq.</p>}
      <PickButtons secondary accept={ACCEPT} label="Choose another" inputLabel="Choose another audio or video file" onFiles={open} />
    </ToolWorkspace>
  );
}
