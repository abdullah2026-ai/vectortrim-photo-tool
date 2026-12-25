import {useCallback, useEffect, useRef, useState} from 'react';

/** Runs one AI request at a time, with cancel and a message when it fails. */
export function useAiTask() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const controllerRef = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setBusy(null);
    setError('');
  }, []);

  useEffect(() => () => controllerRef.current?.abort(), []);

  /** `onDone` is skipped when the task was cancelled or replaced meanwhile */
  const run = useCallback(async <T,>(label: string, job: (signal: AbortSignal) => Promise<T>, onDone: (result: T) => void) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(label);
    setError('');
    try {
      const result = await job(controller.signal);
      if (controllerRef.current === controller) onDone(result);
    } catch (err) {
      if (controllerRef.current === controller) setError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setBusy(null);
      }
    }
  }, []);

  return {busy, error, run, cancel};
}
