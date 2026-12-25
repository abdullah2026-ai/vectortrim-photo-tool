import {useCallback, useEffect, useState} from 'react';
import {TOOLS} from '../tools/registry';
import type {AppView} from '../types/editor';

function readHash(): AppView {
  const id = window.location.hash.replace(/^#\/?/, '');
  if (id === 'tools') return 'tools';
  return TOOLS.find((tool) => tool.id === id)?.id ?? 'converter';
}

/** The open page lives in the address (#/watermark), so Back works and tools can be bookmarked. */
export function useHashRoute(): [AppView, (view: AppView) => void] {
  const [view, setView] = useState<AppView>(readHash);

  useEffect(() => {
    const onChange = () => {
      setView(readHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const navigate = useCallback((next: AppView) => {
    window.location.hash = `/${next}`;
  }, []);

  return [view, navigate];
}
