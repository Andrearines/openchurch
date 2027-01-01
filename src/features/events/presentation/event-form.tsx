'use client';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input-field';
import { validateImageFileForUpload, validateImageFormData, IMAGE_TOO_LARGE_ERROR } from '@/lib/upload-limits';
import { startTransition, useActionState, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { createEventAction, updateEventAction, type EventActionState } from '../actions/event-actions';
import { eventCoverUrl, type Event } from '../domain/event';

const INITIAL_STATE: EventActionState = { error: null, success: null };

const UPLOAD_ERROR = 'No se pudo enviar el formulario. Comprueba que la portada sea PNG, JPEG o WebP de hasta 5 MB e inténtalo de nuevo.';

function isRedirectError(error: unknown): boolean {
  return (
    error instanceof Error &&
    typeof (error as Error & { digest?: unknown }).digest === 'string' &&
    (error as Error & { digest: string }).digest.startsWith('NEXT_REDIRECT')
  );
}

async function submitWithUploadGuard(
  previous: EventActionState,
  formData: FormData,
  action: (prev: EventActionState, fd: FormData) => Promise<EventActionState>,
): Promise<EventActionState> {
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

function localDateTime(date: Date): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

interface EventFormProps {
  event?: Event;
  sedes: readonly { id: string; name: string }[];
  allowedSedeIds: readonly string[];
  defaultStart?: string;
  defaultEnd?: string;
}

export function EventForm({ event, sedes, allowedSedeIds, defaultStart, defaultEnd }: EventFormProps) {
  const baseAction = event ? updateEventAction : createEventAction;
  const [state, action, pending] = useActionState(
    (prev: EventActionState, fd: FormData) => submitWithUploadGuard(prev, fd, baseAction),
    INITIAL_STATE,
  );
  const [preview, setPreview] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [handledSuccess, setHandledSuccess] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const allowed = sedes.filter((sede) => allowedSedeIds.includes(sede.id));

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  if (state.success !== handledSuccess) {
    setHandledSuccess(state.success);
    if (!event && state.success) {
      setPreview(null);
      setCoverError(null);
    }
  }

  useEffect(() => {
    if (!event && state.success) formRef.current?.reset();
  }, [event, state.success]);

  function selectCover(changeEvent: ChangeEvent<HTMLInputElement>) {
    const file = changeEvent.currentTarget.files?.[0] ?? null;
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

  function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    if (pending) return;
    const formData = new FormData(submitEvent.currentTarget);
    const error = validateImageFormData(formData, 'cover') ?? coverError;
    if (error) {
      setCoverError(error);
      return;
    }
    setCoverError(null);
    startTransition(() => action(formData));
  }

  return (
    <Card className="min-w-0 overflow-hidden p-gutter-lg">
      <form ref={formRef} onSubmit={handleSubmit} className="flex min-w-0 flex-col gap-gutter-md">
        {event ? <input type="hidden" name="eventId" value={event.id} /> : null}
        <div className="grid min-w-0 gap-gutter-md sm:grid-cols-2">
          <InputField label="Título" name="title" defaultValue={event?.title} required />
          <InputField
            label="Identificador (slug)"
            name="slug"
            defaultValue={event?.slug}
            hint="Se genera desde el título si lo dejas vacío."
          />
          <InputField
            label="Inicio"
            name="startsAt"
            type="datetime-local"
            defaultValue={event ? localDateTime(event.startsAt) : (defaultStart ?? '')}
            required
          />
          <InputField
            label="Fin"
            name="endsAt"
            type="datetime-local"
            defaultValue={event ? localDateTime(event.endsAt) : (defaultEnd ?? '')}
            required
          />
        </div>
        <InputField
          label="Lugar (opcional)"
          name="location"
          defaultValue={event?.location ?? ''}
          placeholder="Salón principal"
        />
        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="event-description" className="text-label-md text-ink">
            Descripción
          </label>
          <textarea
            id="event-description"
            name="description"
            defaultValue={event?.description}
            rows={6}
            required
            className="min-w-0 rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink transition-colors duration-state-change ease-state-change focus:border-primary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <fieldset className="flex min-w-0 flex-col gap-gutter-sm">
          <legend className="text-label-md text-ink">Sedes</legend>
          <p className="text-body-sm text-ink-2">
            Sin marcar ninguna = evento global. Para compartir, marca todas las sedes implicadas.
          </p>
          {allowed.map((sede) => (
            <label key={sede.id} className="flex items-center gap-gutter-sm text-body-md text-ink">
              <input
                type="checkbox"
                name="sedeIds"
                value={sede.id}
                defaultChecked={event?.sedeIds.includes(sede.id) ?? false}
              />
              {sede.name}
            </label>
          ))}
        </fieldset>

        <div className="flex min-w-0 flex-col gap-gutter-sm">
          <label htmlFor="event-cover" className="text-label-md text-ink">
            Portada opcional (PNG, JPEG o WebP de hasta 5 MB)
          </label>
          <input
            id="event-cover"
            name="cover"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={selectCover}
            aria-invalid={coverError ? true : undefined}
            aria-describedby={coverError ? 'event-cover-error' : undefined}
            className={`min-w-0 rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink file:mr-3 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-on-primary ${coverError ? 'border-danger' : ''}`}
          />
          {coverError ? (
            <p id="event-cover-error" role="alert" className="text-body-sm text-danger">
              {coverError}
            </p>
          ) : null}
          <div className="flex min-w-0 flex-wrap items-center gap-gutter-md">
            {event && eventCoverUrl(event) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={eventCoverUrl(event)!}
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

        <Button type="submit" disabled={pending}>
          {pending ? 'Guardando…' : event ? 'Guardar cambios' : 'Crear evento'}
        </Button>
        {state.error ? <p role="alert" className="text-body-sm text-danger">{state.error}</p> : null}
        {state.success ? <p role="status" className="text-body-sm text-success">{state.success}</p> : null}
      </form>
    </Card>
  );
}
