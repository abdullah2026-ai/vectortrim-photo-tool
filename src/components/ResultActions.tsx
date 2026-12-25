import {Download, Loader2} from 'lucide-react';
import React, {useState} from 'react';
import type {ShowToast} from '../types/editor';
import {downloadFile} from '../utils/fileOutput';
import {formatBytes} from '../utils/formatters';
import {PRIMARY_BUTTON} from './buttonStyles';
import {ShareButton} from './ShareButton';

interface ResultActionsProps {
  label: string;
  extension: string;
  getFiles: () => Promise<File[]>;
  /** What Download saves when it differs from what is shared (a ZIP instead of many files) */
  getDownload?: () => Promise<File>;
  version: string;
  onToast: ShowToast;
  disabled?: boolean;
  children?: React.ReactNode;
}

/** Download + Share pair used by every tool. */
export const ResultActions: React.FC<ResultActionsProps> = ({
  label,
  extension,
  getFiles,
  getDownload,
  version,
  onToast,
  disabled,
  children,
}) => {
  const [busy, setBusy] = useState(false);

  const handleDownload = async () => {
    setBusy(true);
    try {
      const file = getDownload ? await getDownload() : (await getFiles())[0];
      if (!file) return;
      downloadFile(file);
      onToast('success', `Saved ${file.name} (${formatBytes(file.size)})`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not create the file.');
    } finally {
      setBusy(false);
    }
  };

  const Icon = busy ? Loader2 : Download;
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <button type="button" disabled={disabled || busy} onClick={() => void handleDownload()} className={PRIMARY_BUTTON}>
        <Icon className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
        <span>{label}</span>
      </button>
      <ShareButton extension={extension} getFiles={getFiles} version={version} onToast={onToast} disabled={disabled} />
      {children}
    </div>
  );
};
