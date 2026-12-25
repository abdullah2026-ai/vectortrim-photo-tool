import {Copy, KeyRound, Loader2, type LucideIcon, X} from 'lucide-react';
import React, {useState} from 'react';
import {PRIMARY_BUTTON, SECONDARY_BUTTON} from '../components/buttonStyles';
import {ResultActions} from '../components/ResultActions';
import {Choice, Field, InternetNote, TEXT_INPUT} from '../components/ToolUi';
import {useOnlineStatus} from '../hooks/usePWAInstall';
import type {ShowToast} from '../types/editor';
import {toFile} from '../utils/fileOutput';
import {runTextTask, type TextTask} from './aiClient';
import {AI_PROVIDERS, type AiProvider} from './aiKeys';
import {USAGE_PAGES, useAiUsage} from './aiUsage';
import {useAiTask} from './useAiTask';

const PROVIDER_OPTIONS = (['gemini', 'groq'] as const).map((id) => ({id, label: AI_PROVIDERS[id].name}));

/** Small count of what this browser used, with a link to the real limits. */
export const AiUsageNote: React.FC<{provider: AiProvider}> = ({provider}) => {
  const usage = useAiUsage();
  const left = provider === 'groq' && usage.groqLeft !== null ? `, ${usage.groqLeft} left` : '';
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-slate-600">
      <span className="tabular-nums">
        {AI_PROVIDERS[provider].name} today: {usage[provider]} used{left}
        {provider === 'gemini' && usage.images > 0 && ` · photos this month: ${usage.images} (about $${usage.imageCost.toFixed(2)})`}
      </span>
      <a href={USAGE_PAGES[provider]} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-medium text-indigo-600 underline underline-offset-2">
        See limits
      </a>
    </div>
  );
};

interface AiStartProps {
  provider: AiProvider | null;
  canChoose: boolean;
  onProviderChange: (provider: AiProvider) => void;
  icon: LucideIcon;
  label: string;
  /** What gets sent, for the privacy note: "photo", "sound" */
  sends: string;
  /** Only Gemini can do it, and only with billing */
  paid?: boolean;
  /** What the user still has to do; the button waits for it */
  missing?: string;
  busy: string | null;
  error: string;
  onStart: () => void;
  onCancel: () => void;
}

/** Which AI, what is sent, and the button that sends it. Nothing is sent before the button is pressed. */
export const AiStart: React.FC<AiStartProps> = ({provider, canChoose, onProviderChange, icon: Icon, label, sends, paid, missing, busy, error, onStart, onCancel}) => {
  const isOnline = useOnlineStatus();
  if (!provider) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-slate-600">{paid ? 'This tool needs a Gemini API key with billing turned on.' : 'This tool needs a free API key from Gemini or Groq.'} You add it once.</p>
        <a href="#/ai-settings" className={`${PRIMARY_BUTTON} w-full`}>
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          <span>Add a key</span>
        </a>
      </div>
    );
  }
  const {name} = AI_PROVIDERS[provider];
  return (
    <div className="space-y-3">
      {canChoose && !busy && <Choice label="AI" value={provider} onChange={onProviderChange} options={PROVIDER_OPTIONS} />}
      {busy ? (
        <button type="button" onClick={onCancel} className={`${SECONDARY_BUTTON} w-full`}>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>{busy} Tap to cancel</span>
        </button>
      ) : (
        <button type="button" disabled={!isOnline || Boolean(missing)} onClick={onStart} className={`${PRIMARY_BUTTON} w-full`}>
          <Icon className="h-4 w-4" aria-hidden="true" />
          <span>{label}</span>
        </button>
      )}
      {missing && !busy && <p className="text-sm text-slate-600">{missing}</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <AiUsageNote provider={provider} />
      <p className="text-xs leading-relaxed text-slate-600">
        The {paid ? sends : `${sends} is`} sent to {name}.
        {paid && ' Google charges your key for every picture.'}
        {provider === 'gemini' && !paid && ' With a free key, Google may use it to improve its products.'} Do not send anything secret.
      </p>
      <InternetNote />
    </div>
  );
};

const TASKS: ReadonlyArray<{id: TextTask; label: string; title: string}> = [
  {id: 'summary', label: 'Summarize', title: 'Summary'},
  {id: 'bangla', label: 'To Bangla', title: 'In Bangla'},
  {id: 'english', label: 'To English', title: 'In English'},
];

interface TextBoxProps {
  label: string;
  value: string;
  filename: string;
  onChange: (value: string) => void;
  onToast: ShowToast;
}

const TextBox: React.FC<TextBoxProps> = ({label, value, filename, onChange, onToast}) => {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      onToast('success', 'Copied');
    } catch {
      onToast('error', 'Could not copy. Select the text and copy it.');
    }
  };
  return (
    <div className="space-y-3">
      <Field label={label}>
        <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={10} className={`${TEXT_INPUT} h-auto resize-y py-2.5 leading-relaxed`} />
      </Field>
      <ResultActions
        label="Save TXT"
        extension="txt"
        getFiles={async () => [toFile(new Blob([value]), filename, 'txt')]}
        version={value}
        onToast={onToast}
        disabled={!value.trim()}
      >
        <button type="button" disabled={!value.trim()} onClick={() => void copy()} className={SECONDARY_BUTTON}>
          <Copy className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <span>Copy</span>
        </button>
      </ResultActions>
    </div>
  );
};

interface AiTextResultProps {
  text: string;
  onChange: (text: string) => void;
  provider: AiProvider | null;
  filename: string;
  onToast: ShowToast;
}

/** Editable text plus Summarize and Translate. Give it a new `key` for every new text. */
export const AiTextResult: React.FC<AiTextResultProps> = ({text, onChange, provider, filename, onToast}) => {
  const {busy, error, run, cancel} = useAiTask();
  const [extra, setExtra] = useState<{task: TextTask; text: string} | null>(null);
  const isOnline = useOnlineStatus();
  const extraTitle = TASKS.find((task) => task.id === extra?.task)?.title ?? '';

  const start = (task: TextTask) => {
    if (!provider) return;
    void run(
      task,
      (signal) => runTextTask(provider, task, text, signal),
      (result) => {
        setExtra({task, text: result.text});
        if (!result.text) onToast('error', 'The AI gave an empty answer. Try again.');
        else if (result.truncated) onToast('info', 'Too long: the end is missing.');
      },
    );
  };

  return (
    <div className="mt-5 space-y-5 border-t border-slate-200 pt-5">
      <TextBox label="Text (AI can make mistakes, so check it)" value={text} filename={filename} onChange={onChange} onToast={onToast} />
      <div className="flex flex-wrap items-center gap-2.5">
        {TASKS.map(({id, label}) => (
          <button key={id} type="button" disabled={!provider || !isOnline || busy !== null || !text.trim()} onClick={() => start(id)} className={SECONDARY_BUTTON}>
            {busy === id && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>{label}</span>
          </button>
        ))}
        {busy && (
          <button type="button" onClick={cancel} className={SECONDARY_BUTTON}>
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Cancel</span>
          </button>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {extra?.text && (
        <TextBox
          label={extraTitle}
          value={extra.text}
          filename={`${filename}-${extra.task}`}
          onChange={(value) => setExtra({...extra, text: value})}
          onToast={onToast}
        />
      )}
    </div>
  );
};
