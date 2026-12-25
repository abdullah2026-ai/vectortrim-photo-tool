import {CircleCheck, ExternalLink, KeyRound, Loader2} from 'lucide-react';
import {type FormEvent, useState} from 'react';
import {checkAiKey} from '../ai/aiClient';
import {AI_PROVIDERS, type AiProvider, saveAiKey, useAiKeys} from '../ai/aiKeys';
import {AiUsageNote} from '../ai/AiParts';
import {PRIMARY_BUTTON, SECONDARY_BUTTON} from '../components/buttonStyles';
import {Field, InternetNote, TEXT_INPUT, ToolCard} from '../components/ToolUi';
import {useOnlineStatus} from '../hooks/usePWAInstall';
import type {ShowToast} from '../types/editor';
import type {ToolProps} from './registry';

function KeyForm({provider, usedFor, onToast}: {provider: AiProvider; usedFor: string; onToast: ShowToast}) {
  const {name, keyUrl, keySite} = AI_PROVIDERS[provider];
  const saved = useAiKeys()[provider];
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isOnline = useOnlineStatus();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const key = text.trim();
    if (!key) return;
    setBusy(true);
    setError('');
    try {
      await checkAiKey(provider, key);
      const stored = saveAiKey(provider, key);
      setText('');
      onToast('success', stored ? `${name} key works and is saved` : `${name} key works until you close this page`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The key could not be checked.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 rounded-xl border border-slate-200 p-4 text-left">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-base font-semibold text-slate-900">{name}</h2>
        {saved && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Key saved, ends in {saved.slice(-4)}
          </span>
        )}
      </div>
      <p className="text-xs text-slate-600">{usedFor}</p>
      <Field label={saved ? 'Replace the key' : 'API key'}>
        <input
          type="password"
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className={TEXT_INPUT}
        />
      </Field>
      {saved && <AiUsageNote provider={provider} />}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-wrap items-center gap-2.5">
        <button type="submit" disabled={!text.trim() || busy || !isOnline} className={PRIMARY_BUTTON}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          <span>Check and save</span>
        </button>
        {saved && (
          <button
            type="button"
            onClick={() => {
              const removed = saveAiKey(provider, '');
              onToast(removed ? 'info' : 'error', removed ? `${name} key removed` : 'The browser blocked removing the key.');
            }}
            className={SECONDARY_BUTTON}
          >
            Remove
          </button>
        )}
        <a
          href={keyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={SECONDARY_BUTTON}
        >
          <ExternalLink className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <span>Get a key from {keySite}</span>
        </a>
      </div>
    </form>
  );
}

export default function AiSettingsTool({onToast}: ToolProps) {
  return (
    <ToolCard
      icon={KeyRound}
      title="AI Settings"
      description="The AI tools need an API key. A free one is enough for all but AI Photo Studio; with both you can choose."
    >
      <InternetNote />
      <div className="mt-5 w-full max-w-lg space-y-4">
        <KeyForm provider="gemini" usedFor="First choice for Image to Text and Caption Maker. Also does Audio to Text. AI Photo Studio needs billing turned on for this key." onToast={onToast} />
        <KeyForm provider="groq" usedFor="First choice for Audio to Text. Also does Image to Text and Caption Maker." onToast={onToast} />
        <p className="text-left text-xs leading-relaxed text-slate-600">
          The counts are for this browser only. See limits shows the real numbers for your key. Keys are saved only in this browser and are sent only to their own service. Do not save them on a computer you share.
        </p>
      </div>
    </ToolCard>
  );
}
