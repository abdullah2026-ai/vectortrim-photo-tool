import {useState, useSyncExternalStore} from 'react';

export type AiProvider = 'gemini' | 'groq';

export const AI_PROVIDERS: Record<AiProvider, {name: string; keyUrl: string; keySite: string}> = {
  gemini: {name: 'Gemini', keyUrl: 'https://aistudio.google.com/apikey', keySite: 'Google AI Studio'},
  groq: {name: 'Groq', keyUrl: 'https://console.groq.com/keys', keySite: 'the Groq console'},
};

type AiKeys = Record<AiProvider, string>;

/** Keys live only in this browser. Never put one in the code: the built site is public. */
const storageKey = (provider: AiProvider) => `vectortrim-ai-key-${provider}`;

function readKey(provider: AiProvider): string {
  try {
    return localStorage.getItem(storageKey(provider)) ?? '';
  } catch {
    return '';
  }
}

let keys: AiKeys = {gemini: readKey('gemini'), groq: readKey('groq')};
const listeners = new Set<() => void>();

export function getAiKey(provider: AiProvider): string {
  return keys[provider];
}

/** Returns false when the browser blocks storage: the key then works until the page closes. */
export function saveAiKey(provider: AiProvider, key: string): boolean {
  keys = {...keys, [provider]: key};
  listeners.forEach((listener) => listener());
  try {
    if (key) localStorage.setItem(storageKey(provider), key);
    else localStorage.removeItem(storageKey(provider));
    return true;
  } catch {
    return false;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useAiKeys(): AiKeys {
  return useSyncExternalStore(subscribe, () => keys);
}

/** The AI a tool uses: its preferred one, or whichever has a key. Null when there is no key at all. */
export function useAiProvider(preferred: AiProvider) {
  const saved = useAiKeys();
  const [chosen, setChosen] = useState<AiProvider>(preferred);
  const other: AiProvider = chosen === 'gemini' ? 'groq' : 'gemini';
  const provider = saved[chosen] ? chosen : saved[other] ? other : null;
  return {provider, setProvider: setChosen, canChoose: Boolean(saved.gemini && saved.groq)};
}
