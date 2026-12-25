import {useCallback, useState} from 'react';
import type {CropHistorySnapshot, CropRect, RotationDegrees} from '../types/editor';

const MAX_HISTORY_STEPS = 40;

interface HistoryState {
  past: CropHistorySnapshot[];
  present: CropHistorySnapshot;
  future: CropHistorySnapshot[];
}

const DEFAULT_SNAPSHOT: CropHistorySnapshot = {
  crop: {x: 0, y: 0, width: 100, height: 100},
  rotation: 0,
  flipped: false,
};

function snapshotsEqual(a: CropHistorySnapshot, b: CropHistorySnapshot): boolean {
  return (
    a.rotation === b.rotation &&
    a.flipped === b.flipped &&
    Math.abs(a.crop.x - b.crop.x) < 0.01 &&
    Math.abs(a.crop.y - b.crop.y) < 0.01 &&
    Math.abs(a.crop.width - b.crop.width) < 0.01 &&
    Math.abs(a.crop.height - b.crop.height) < 0.01
  );
}

export function useCropHistory() {
  const [history, setHistory] = useState<HistoryState>({
    past: [],
    present: DEFAULT_SNAPSHOT,
    future: [],
  });

  /**
   * Live drag update: mutates present without pushing intermediate frames onto undo stack.
   */
  const setLiveCrop = useCallback((nextCrop: CropRect) => {
    setHistory((prev) => ({
      ...prev,
      present: {...prev.present, crop: nextCrop},
    }));
  }, []);

  /**
   * Commits a snapshot onto the Undo stack (deduplicating no-op edits).
   */
  const commitSnapshot = useCallback(
    (nextSnapshot: CropHistorySnapshot, baseSnapshot?: CropHistorySnapshot) => {
      setHistory((prev) => {
        const anchor = baseSnapshot ?? prev.present;
        if (snapshotsEqual(anchor, nextSnapshot)) {
          return {...prev, present: nextSnapshot};
        }
        const nextPast = [...prev.past, anchor].slice(-MAX_HISTORY_STEPS);
        return {
          past: nextPast,
          present: nextSnapshot,
          future: [],
        };
      });
    },
    [],
  );

  /**
   * Resets history completely when a new file is loaded.
   */
  const resetHistory = useCallback((width: number, height: number, rotation: RotationDegrees = 0) => {
    setHistory({
      past: [],
      present: {
        crop: {x: 0, y: 0, width, height},
        rotation,
        flipped: false,
      },
      future: [],
    });
  }, []);

  const undo = useCallback(() => {
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future].slice(0, MAX_HISTORY_STEPS),
      };
    });
  }, []);

  const redo = useCallback(() => {
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      return {
        past: [...prev.past, prev.present].slice(-MAX_HISTORY_STEPS),
        present: next,
        future: prev.future.slice(1),
      };
    });
  }, []);

  return {
    crop: history.present.crop,
    rotation: history.present.rotation,
    flipped: history.present.flipped,
    present: history.present,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    setLiveCrop,
    commitSnapshot,
    resetHistory,
    undo,
    redo,
  };
}
