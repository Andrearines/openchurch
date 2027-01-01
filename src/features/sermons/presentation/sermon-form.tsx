'use client';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input-field';
import { validateImageFileForUpload, validateImageFormData, IMAGE_TOO_LARGE_ERROR } from '@/lib/upload-limits';
import { startTransition, useActionState, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  createSermonAction,
  updateSermonAction,
  type SermonActionState,
} from '../actions/sermon-actions';
import { validateAudioMetadata } from '../domain/audio';
import { sermonCoverUrl, type Sermon, type SermonAudioRef } from '../domain/sermon';

const INITIAL_STATE: SermonActionState = { error: null, success: null };

const UPLOAD_ERROR = 'No se pudo enviar el formulario. Comprueba que la portada sea PNG, JPEG o WebP de hasta 5 MB e inténtalo de nuevo.';

function isRedirectError(error: unknown): boolean {
  return (
    error instanceof Error &&
    typeof (error as Error & { digest?: unknown }).digest === 'string' &&
    (error as Error & { digest: string }).digest.startsWith('NEXT_REDIRECT')
  );
}

async function submitWithUploadGuard(
  previous: SermonActionState,
  formData: FormData,
  action: (prev: SermonActionState, fd: FormData) => Promise<SermonActionState>,
): Promise<SermonActionState> {
  try {
    return await action(previous, formData);
  } catch (error) {
    if (isRedirectError(error)) throw error;
    const message = error instanceof Error ? error.message : '';
    if (message.includes('Body exceeded') || message.includes('413')) {
      return { error: IMAGE_TOO_LARGE_ERROR, success: null };
    }
    return { error: UPLOAD_ERROR, success: null };
  }
}

interface AudioUploadResponse {
  key?: string;
  mime?: string;
  size?: number;
  error?: string;
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function SermonForm({ sermon }: { sermon?: Sermon }) {
  const baseAction = sermon ? updateSermonAction : createSermonAction;
  const [state, action, pending] = useActionState(
    (prev: SermonActionState, fd: FormData) => submitWithUploadGuard(prev, fd, baseAction),
    INITIAL_STATE,
  );
  const [audio, setAudio] = useState<SermonAudioRef | null>(
    sermon
      ? { key: sermon.audioKey, mime: sermon.audioMime, size: sermon.audioSizeBytes }
      : null,
  );
  const [audioName, setAudioName] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [handledSuccess, setHandledSuccess] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  if (state.success !== handledSuccess) {
    setHandledSuccess(state.success);
    if (!sermon && state.success) {
      setAudio(null);
      setAudioName(null);
      setPreview(null);
      setCoverError(null);
      setUploadError(null);
    }
  }

  useEffect(() => {
    if (!sermon && state.success) formRef.current?.reset();
  }, [sermon, state.success]);

  function selectCover(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0] ?? null;
    if (preview) URL.revokeObjectURL(preview);
    const error = validateImageFileForUpload(file);
    if (error) {
      setCoverError(error);
      setPreview(null);
      return;
    }
    setCoverError(null);
    setPreview(file ? URL.createObjectURL(file) : null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || uploading) return;
    const formData = new FormData(event.currentTarget);
    const error = validateImageFormData(formData, 'cover') ?? coverError;
    if (error) {
      setCoverError(error);
      return;
    }
    setCoverError(null);
    startTransition(() => action(formData));
  }

  async function uploadAudio(file: File) {
    const metadataError = validateAudioMetadata({ name: file.name, type: file.type, size: file.size });
    if (metadataError) {
      setUploadError(metadataError);
      return;
    }
    setUploading(true);
    setUploadError(null);
    try {
      const data = new FormData();
      data.set('audio', file);
      const response = await fetch('/api/uploads/audio', { method: 'POST', body: data });
      let result: AudioUploadResponse | null = null;
      try {
        result = (await response.json()) as AudioUploadResponse;
      } catch {
        result = null;
      }
      if (!response.ok || !result?.key || !result.mime || result.size === undefined) {
        const fallback =
          response.status === 413
            ? 'El audio es demasiado grande para el servidor.'
            : 'No se pudo subir el audio.';
        setUploadError(result?.error ?? fallback);
        return;
      }
      setAudio({ key: result.key, mime: result.mime, size: result.size });
      setAudioName(`${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB`);
    } catch {
      setUploadError('No se pudo subir el audio. Inténtalo de nuevo.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <Card className="min-w-0 overflow-hidden p-gutter-lg">
      <form ref={formRef} onSubmit={handleSubmit} className="flex min-w-0 flex-col gap-gutter-md">
        {sermon ? <input type="hidden" name="sermonId" value={sermon.id} /> : null}
        <input type="hidden" name="audioKey" value={audio?.key ?? ''} />
        <input type="hidden" name="audioMime" value={audio?.mime ?? ''} />
        <input type="hidden" name="audioSize" value={audio?.size ?? 0} />
        <div className="grid min-w-0 gap-gutter-md sm:grid-cols-2">
          <InputField label="Título" name="title" defaultValue={sermon?.title} required />
          <InputField
            label="Identificador (slug)"
            name="slug"
            defaultValue={sermon?.slug}
            hint="Se genera desde el título si lo dejas vacío."
          />
          <InputField
            label="Pasaje bíblico"
            name="passage"
            defaultValue={sermon?.passage}
            placeholder="Juan 3:16"
            required
          />
          <InputField
            label="Predicador"
            name="speaker"
            defaultValue={sermon?.speaker}
            required
          />
          <InputField
            label="Fecha de la prédica"
            name="preachedAt"
            type="date"
            defaultValue={sermon ? formatDate(sermon.preachedAt) : formatDate(new Date())}
            required
          />
        </div>
        <InputField
          label="Resumen"
          name="summary"
          defaultValue={sermon?.summary}
          required
        />
        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="sermon-body" className="text-label-md text-ink">
            Texto de la prédica
          </label>
          <textarea
            id="sermon-body"
            name="body"
            defaultValue={sermon?.body}
            rows={10}
            required
            className="min-w-0 rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink transition-colors duration-state-change ease-state-change focus:border-primary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <p className="text-body-sm text-ink-2">
            Texto plano: separa los párrafos con una línea en blanco.
          </p>
        </div>

        <div className="flex min-w-0 flex-col gap-gutter-sm">
          <label htmlFor="sermon-audio" className="text-label-md text-ink">
            Audio (MP3, M4A, WAV o WebM)
          </label>
          <input
            id="sermon-audio"
            type="file"
            accept="audio/mpeg,audio/mp3,audio/mp4,audio/wav,audio/x-wav,audio/webm,.mp3,.m4a,.wav,.webm"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) void uploadAudio(file);
            }}
            className="min-w-0 rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink file:mr-3 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-on-primary"
          />
          <p className="text-body-sm text-ink-2" role="status">
            {uploading ? 'Subiendo audio…' : audioName ?? (sermon ? 'Audio guardado' : 'Aún no hay audio seleccionado.')}
          </p>
          {audio ? (
            <p className="text-body-sm text-success">Audio listo para guardar.</p>
          ) : null}
          {uploadError ? (
            <p role="alert" className="text-body-sm text-danger">
              {uploadError}
            </p>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col gap-gutter-sm">
          <label htmlFor="sermon-cover" className="text-label-md text-ink">
            Portada opcional (PNG, JPEG o WebP de hasta 5 MB)
          </label>
          <input
            id="sermon-cover"
            name="cover"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={selectCover}
            aria-invalid={coverError ? true : undefined}
            aria-describedby={coverError ? 'sermon-cover-error' : undefined}
            className={`min-w-0 rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink file:mr-3 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-on-primary ${coverError ? 'border-danger' : ''}`}
          />
          {coverError ? (
            <p id="sermon-cover-error" role="alert" className="text-body-sm text-danger">
              {coverError}
            </p>
          ) : null}
          <div className="flex min-w-0 flex-wrap items-center gap-gutter-md">
            {sermon && sermonCoverUrl(sermon) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={sermonCoverUrl(sermon)!}
                alt="Portada actual"
                className="h-16 w-16 rounded border border-line object-cover"
              />
            ) : null}
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={preview}
                alt="Vista previa de la portada"
                className="h-16 w-16 rounded border border-line object-cover"
              />
            ) : null}
          </div>
        </div>

        <Button type="submit" disabled={pending || uploading || !audio}>
          {pending ? 'Guardando…' : sermon ? 'Guardar cambios' : 'Guardar borrador'}
        </Button>
        {state.error ? <p role="alert" className="text-body-sm text-danger">{state.error}</p> : null}
        {state.success ? <p role="status" className="text-body-sm text-success">{state.success}</p> : null}
      </form>
    </Card>
  );
}
