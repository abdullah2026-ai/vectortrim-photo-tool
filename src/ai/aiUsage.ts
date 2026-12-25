import {useSyncExternalStore} from 'react';
import type {AiProvider} from './aiKeys';

/**
 * What this browser has used. Gemini does not tell an app how much is left, so this only counts;
 * the real numbers, over all devices, are on the pages in `USAGE_PAGES`.
 */
export interface AiUsage {
  day: string;
  month: string;
  gemini: number;
  groq: number;
  /** Groq's own count of what is left today, when the browser is allowed to read it */
  groqLeft: number | null;
  images: number;
  /** Estimate in US dollars */
  imageCost: number;
}

export const USAGE_PAGES: Record<AiProvider, string> = {
  gemini: 'https://aistudio.google.com/rate-limit',
  groq: 'https://console.groq.com/settings/limits',
};

const STORAGE_KEY = 'vectortrim-ai-usage';
/** Gemini's day starts at midnight in California */
const today = () => new Date().toLocaleDateString('en-CA', {timeZone: 'America/Los_Angeles'});

function fresh(old: Partial<AiUsage>): AiUsage {
  const day = today();
  const month = day.slice(0, 7);
  const sameDay = old.day === day;
  const sameMonth = old.month === month;
  return {
    day,
    month,
    gemini: (sameDay && old.gemini) || 0,
    groq: (sameDay && old.groq) || 0,
    groqLeft: (sameDay && old.groqLeft) || null,
    images: (sameMonth && old.images) || 0,
    imageCost: (sameMonth && old.imageCost) || 0,
  };
}

function read(): AiUsage {
  try {
    return fresh(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') ?? {});
  } catch {
    return fresh({});
  }
}

let usage = read();
const listeners = new Set<() => void>();

function save(change: (now: AiUsage) => Partial<AiUsage>) {
  // Read again: another tab may have counted too
  const now = read();
  usage = {...now, ...change(now)};
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(usage));
  } catch {
    // Without storage the count lasts until the page closes
  }
  listeners.forEach((listener) => listener());
}

export function countRequest(provider: AiProvider, headers: Headers) {
  const left = headers.get('x-ratelimit-remaining-requests');
  save((now) => ({[provider]: now[provider] + 1, ...(provider === 'groq' && left ? {groqLeft: Number(left)} : {})}));
}

export function countImage(cost: number) {
  save((now) => ({images: now.images + 1, imageCost: now.imageCost + cost}));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function current(): AiUsage {
  // A page left open over midnight starts a new day
  if (usage.day !== today()) usage = fresh(usage);
  return usage;
}

export const useAiUsage = (): AiUsage => useSyncExternalStore(subscribe, current);
