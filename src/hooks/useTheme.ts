import {useSyncExternalStore} from 'react';

export type ThemeChoice = 'light' | 'dark';

const STORAGE_KEY = 'vectortrim-theme';
const listeners = new Set<() => void>();

/** index.html sets data-theme before React loads (stored choice, else the device setting). */
function readTheme(): ThemeChoice {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export function setTheme(theme: ThemeChoice) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // storage unavailable (private mode): choice just won't persist
  }
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useTheme(): ThemeChoice {
  return useSyncExternalStore(subscribe, readTheme, () => 'light');
}
