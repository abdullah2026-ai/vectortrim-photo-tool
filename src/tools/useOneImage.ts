import {useCallback, useEffect, useRef} from 'react';
import type {ShowToast} from '../types/editor';
import {useImageList} from './useImageList';

/** One image, replaced by choosing or pasting another. `onNew` clears what belonged to the old one. */
export function useOneImage(active: boolean, onToast: ShowToast, onNew: () => void) {
  const {images, isLoading, add, clear} = useImageList(onToast);
  const onNewRef = useRef(onNew);
  onNewRef.current = onNew;

  const open = useCallback(
    (files: File[]) => {
      onNewRef.current();
      clear();
      void add(files.slice(0, 1));
    },
    [add, clear],
  );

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

  return {image: images[0], isLoading, open};
}
