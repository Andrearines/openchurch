'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input-field';
import { INITIAL_SEDE_STATE } from '../actions/sede-action-state';
import { createSedeAction, updateSedeAction } from '../actions/sede-actions';
import type { Sede } from '../domain/sede';

interface SedeFormProps {
  sede?: Sede;
  onDone?: () => void;
}

export function SedeForm({ sede, onDone }: SedeFormProps) {
  const action = sede ? updateSedeAction : createSedeAction;
  const [state, formAction, pending] = useActionState(action, INITIAL_SEDE_STATE);

  return (
    <Card className="min-w-0 overflow-hidden p-gutter-lg">
      <form action={formAction} className="flex min-w-0 flex-col gap-gutter-md">
        {sede ? <input type="hidden" name="sedeId" value={sede.id} /> : null}
        <div className="grid min-w-0 gap-gutter-md sm:grid-cols-2">
          <InputField
            label="Nombre de la sede"
            name="name"
            defaultValue={sede?.name}
            placeholder="Sede Norte"
            required
          />
          <InputField
            label="Identificador (slug)"
            name="slug"
            defaultValue={sede?.slug}
            hint="Minúsculas, números y guiones. Se usa en /web/tu-sede."
            required
          />
          <InputField
            label="Ubicación"
            name="location"
            defaultValue={sede?.location ?? ''}
            placeholder="Bogotá"
          />
          <InputField
            label="Ciudad"
            name="city"
            defaultValue={sede?.city ?? ''}
            placeholder="Bogotá"
          />
          <InputField
            label="Dirección"
            name="address"
            defaultValue={sede?.address ?? ''}
            placeholder="Calle 1 # 2-3"
          />
          <InputField
            label="Nombre del pastor"
            name="pastorName"
            defaultValue={sede?.pastorName}
            required
          />
          <InputField
            label="Correo del pastor"
            name="pastorEmail"
            type="email"
            defaultValue={sede?.pastorEmail}
            required
          />
        </div>
        <div className="flex min-w-0 flex-col gap-gutter-sm">
          <label htmlFor="logo" className="text-label-md text-ink">
            Logo de la sede (opcional)
          </label>
          <input
            id="logo"
            name="logo"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="min-w-0 rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink file:mr-3 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-on-primary"
          />
          <p className="text-body-sm text-ink-2">PNG, JPEG o WebP · máximo 2 MB.</p>
          {sede?.logoKey ? (
            <label className="flex items-center gap-gutter-sm text-body-sm text-ink-2">
              <input type="checkbox" name="removeLogo" />
              Quitar el logo actual
            </label>
          ) : null}
        </div>
        <label className="flex items-center gap-gutter-sm text-body-md text-ink">
          <input
            type="checkbox"
            name="isMain"
            defaultChecked={sede?.isMain ?? false}
          />
          Marcar como sede principal
        </label>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <Button type="submit" disabled={pending}>
            {pending ? 'Guardando…' : sede ? 'Guardar cambios' : 'Crear sede'}
          </Button>
          {onDone ? (
            <Button type="button" variant="ghost" onClick={onDone} disabled={pending}>
              Cancelar
            </Button>
          ) : null}
        </div>
        {state.error ? (
          <p role="alert" className="text-body-sm text-danger">
            {state.error}
          </p>
        ) : null}
        {state.success ? (
          <p role="status" className="text-body-sm text-success">
            {state.success}
          </p>
        ) : null}
      </form>
    </Card>
  );
}
