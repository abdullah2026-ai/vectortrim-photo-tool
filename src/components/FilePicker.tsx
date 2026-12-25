import {Camera, type LucideIcon, Upload} from 'lucide-react';
import React, {useRef, useState} from 'react';
import {PRIMARY_BUTTON, SECONDARY_BUTTON} from './buttonStyles';

export const IMAGE_ACCEPT = '.png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml';

interface PickButtonsProps {
  accept: string;
  label: string;
  inputLabel: string;
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  camera?: boolean;
  disabled?: boolean;
  /** Quiet style for "add more" once something is loaded */
  secondary?: boolean;
}

/** "Choose file" plus, on phones and tablets, "Take Photo". */
export const PickButtons: React.FC<PickButtonsProps> = ({
  accept,
  label,
  inputLabel,
  onFiles,
  multiple,
  camera,
  disabled,
  secondary,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    // Reset so choosing the same file again still triggers onChange
    e.target.value = '';
    if (files.length > 0) onFiles(files);
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={handleChange}
        className="hidden"
        aria-label={inputLabel}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className={secondary ? SECONDARY_BUTTON : PRIMARY_BUTTON}
      >
        <Upload className="h-4 w-4" aria-hidden="true" />
        <span>{label}</span>
      </button>
      {camera && (
        <>
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleChange}
            className="hidden"
          />
          {/* Phones and tablets only: `capture` is ignored on desktop */}
          <button
            type="button"
            disabled={disabled}
            onClick={() => cameraRef.current?.click()}
            className={`${SECONDARY_BUTTON} pointer-fine:hidden`}
          >
            <Camera className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <span>Take Photo</span>
          </button>
        </>
      )}
    </>
  );
};

interface FileDropzoneProps extends PickButtonsProps {
  icon: LucideIcon;
  title: string;
  description: string;
  hint: React.ReactNode;
  /** Extra buttons after the pick buttons */
  children?: React.ReactNode;
}

/** Empty state of every file tool: drop area, heading and pick buttons. */
export const FileDropzone: React.FC<FileDropzoneProps> = ({icon: Icon, title, description, hint, children, ...pick}) => {
  const [isDragOver, setIsDragOver] = useState(false);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setIsDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        const files = Array.from(e.dataTransfer.files ?? []);
        if (files.length > 0) pick.onFiles(pick.multiple ? files : files.slice(0, 1));
      }}
      className={`relative flex min-h-[340px] sm:min-h-[440px] lg:min-h-[520px] flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 sm:p-10 text-center transition-colors ${
        isDragOver ? 'border-indigo-500 bg-indigo-50/70' : 'border-slate-300 bg-white hover:border-slate-400'
      }`}
    >
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
        <Icon className="h-7 w-7" aria-hidden="true" />
      </div>
      <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 text-balance">{title}</h1>
      <p className="mt-2 max-w-md text-sm text-slate-600 leading-relaxed">{description}</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <PickButtons {...pick} />
        {children}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-slate-500">{hint}</div>
    </div>
  );
};
