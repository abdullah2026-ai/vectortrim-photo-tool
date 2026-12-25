import {useCallback, useEffect, useRef, useState} from 'react';
import type {LoadedImageAsset, ShowToast} from '../types/editor';
import {loadImageFile} from '../utils/fileLoader';

/** Ordered list of loaded images that frees each preview when it is no longer needed. */
export function useImageList(onToast: ShowToast) {
  const [images, setImages] = useState<LoadedImageAsset[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const imagesRef = useRef(images);
  imagesRef.current = images;

  useEffect(() => () => imagesRef.current.forEach((image) => URL.revokeObjectURL(image.previewUrl)), []);

  const add = useCallback(
    async (files: File[]) => {
      setIsLoading(true);
      for (const file of files) {
        try {
          const image = await loadImageFile(file);
          setImages((prev) => [...prev, image]);
        } catch (err) {
          onToast('error', `${file.name}: ${err instanceof Error ? err.message : 'could not be opened.'}`);
        }
      }
      setIsLoading(false);
    },
    [onToast],
  );

  const remove = useCallback((id: string) => {
    setImages((prev) =>
      prev.filter((image) => {
        if (image.id !== id) return true;
        URL.revokeObjectURL(image.previewUrl);
        return false;
      }),
    );
  }, []);

  const clear = useCallback(() => {
    imagesRef.current.forEach((image) => URL.revokeObjectURL(image.previewUrl));
    setImages([]);
  }, []);

  const move = useCallback((index: number, direction: -1 | 1) => {
    setImages((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }, []);

  return {images, isLoading, add, remove, clear, move};
}
