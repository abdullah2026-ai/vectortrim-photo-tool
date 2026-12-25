import {Loader2, Share2} from 'lucide-react';
import React, {useMemo, useRef, useState} from 'react';
import type {ShowToast} from '../types/editor';
import {canShareExtension} from '../utils/fileOutput';
import {SECONDARY_BUTTON} from './buttonStyles';

interface ShareButtonProps {
  /** Extension of the shared file; the button is hidden when it cannot be shared here */
  extension: string;
  getFiles: () => Promise<File[]>;
  /** Changes whenever the result would change, so an already prepared file is reused only while valid */
  version: string;
  onToast: ShowToast;
  disabled?: boolean;
  iconOnly?: boolean;
}

export const ShareButton: React.FC<ShareButtonProps> = ({extension, getFiles, version, onToast, disabled, iconOnly}) => {
  const [busy, setBusy] = useState(false);
  const preparedRef = useRef<{version: string; files: File[]} | null>(null);
  const supported = useMemo(() => canShareExtension(extension), [extension]);
  if (!supported) return null;

  const handleShare = async () => {
    setBusy(true);
    try {
      const files = preparedRef.current?.version === version ? preparedRef.current.files : await getFiles();
      if (files.length === 0) return;
      preparedRef.current = {version, files};
      await navigator.share({files});
      preparedRef.current = null;
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'AbortError') return;
      // Browsers only open the share menu right after a tap; a long export uses that up
      if (name === 'NotAllowedError' && preparedRef.current) onToast('info', 'File is ready. Tap Share again.');
      else onToast('error', err instanceof Error ? `Could not share: ${err.message}` : 'Could not share.');
    } finally {
      setBusy(false);
    }
  };

  const Icon = busy ? Loader2 : Share2;
  return (
    <button
      type="button"
      disabled={disabled || busy}
      onClick={() => void handleShare()}
      aria-label="Share"
      title="Share"
      className={
        iconOnly
          ? 'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45'
          : SECONDARY_BUTTON
      }
    >
      <Icon className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
      {!iconOnly && <span>Share</span>}
    </button>
  );
};
