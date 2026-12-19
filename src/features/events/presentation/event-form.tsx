'use client';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input-field';
import { useActionState, useEffect, useState } from 'react';
import { createEventAction, updateEventAction, type EventActionState } from '../actions/event-actions';
import { eventCoverUrl, type Event } from '../domain/event';

const INITIAL_STATE: EventActionState = { error: null, success: null };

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
  const [state, action, pending] = useActionState(
    event ? updateEventAction : createEventAction,
    INITIAL_STATE,
  );
  const [preview, setPreview] = useState<string | null>(null);
  const allowed = sedes.filter((sede) => allowedSedeIds.includes(sede.id));

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  return (
    <Card className="min-w-0 overflow-hidden p-gutter-lg">
      <form action={action} className="flex min-w-0 flex-col gap-gutter-md">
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
            Portada opcional (PNG, JPEG o WebP de hasta 2 MB)
          </label>
          <input
            id="event-cover"
            name="cover"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(changeEvent) => {
              const file = changeEvent.currentTarget.files?.[0];
              setPreview(file ? URL.createObjectURL(file) : null);
            }}
            className="min-w-0 rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink file:mr-3 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-on-primary"
          />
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
