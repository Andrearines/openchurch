'use client';

import { ImageOff, UploadCloud, X } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';

export interface LogoSelection {
  file: File;
  name: string;
  preview: string;
}

interface LogoDropzoneProps {
  value: LogoSelection | null;
  error?: string;
  onFile: (file: File) => string | null;
  onClear: () => void;
}

export function LogoDropzone({ value, error, onFile, onClear }: LogoDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function accept(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    const rejection = onFile(file);
    if (rejection && inputRef.current) inputRef.current.value = '';
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    accept(event.target.files);
  }

  function handleDrop(event: DragEvent<HTMLInputElement>) {
    event.preventDefault();
    setDragging(false);
    accept(event.dataTransfer.files);
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor="logo" className="text-label-md text-ink">
        Logo (recomendado)
      </label>
      <div
        className={`relative rounded-md border border-dashed transition-colors duration-state-change ease-state-change ${
          dragging ? 'border-primary bg-primary-soft' : 'border-line bg-surface-2'
        }`}
      >
        <input
          ref={inputRef}
          id="logo"
          name="logo"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleChange}
          onDragEnter={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'logo-error' : 'logo-hint'}
          className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none flex min-h-28 flex-col items-center justify-center gap-gutter-sm p-gutter-md text-center rounded-md peer-focus-visible:ring-2 peer-focus-visible:ring-primary"
        >
          {value ? (
            <>
              {value.preview ? (
                <div
                  className="h-16 w-16 rounded border border-line bg-surface bg-cover bg-center"
                  style={{ backgroundImage: `url("${value.preview}")` }}
                />
              ) : (
                <ImageOff size={24} strokeWidth={1.6} className="text-ink-2" />
              )}
              <span className="max-w-full break-all text-body-sm text-ink">{value.name}</span>
            </>
          ) : (
            <>
              <UploadCloud size={24} strokeWidth={1.6} className="text-primary" />
              <span className="text-body-sm text-ink">Arrastra el logo aquí o pulsa para elegirlo</span>
              <span className="text-body-sm text-ink-2">PNG, JPEG o WebP · máximo 2 MB</span>
            </>
          )}
        </div>
      </div>
      {value ? (
        <button
          type="button"
          onClick={onClear}
          aria-label="Quitar logo"
          className="inline-flex min-h-11 items-center gap-gutter-sm self-start rounded px-gutter-md text-body-sm text-ink-2 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <X size={16} strokeWidth={1.6} aria-hidden="true" />
          Quitar logo
        </button>
      ) : null}
      <p id="logo-hint" className="text-body-sm text-ink-2">
        SVG no compatible.
      </p>
      {error ? (
        <p id="logo-error" role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
