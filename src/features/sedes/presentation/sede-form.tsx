'use client';

import { startTransition, useActionState, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input-field';
import { validateImageFileForUpload, validateImageFormData, IMAGE_TOO_LARGE_ERROR } from '@/lib/upload-limits';
import { INITIAL_SEDE_STATE, type SedeActionState } from '../actions/sede-action-state';
import { createSedeAction, updateSedeAction } from '../actions/sede-actions';
import type { Sede } from '../domain/sede';

const UPLOAD_ERROR = 'No se pudo enviar el formulario. Comprueba que el logo sea PNG, JPEG o WebP de hasta 5 MB e inténtalo de nuevo.';

function isRedirectError(error: unknown): boolean {
  return (
    error instanceof Error &&
    typeof (error as Error & { digest?: unknown }).digest === 'string' &&
    (error as Error & { digest: string }).digest.startsWith('NEXT_REDIRECT')
  );
}

async function submitWithUploadGuard(
  previous: SedeActionState,
  formData: FormData,
  action: (prev: SedeActionState, fd: FormData) => Promise<SedeActionState>,
): Promise<SedeActionState> {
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

interface SedeFormProps {
  sede?: Sede;
  onDone?: () => void;
}

export function SedeForm({ sede, onDone }: SedeFormProps) {
  const baseAction = sede ? updateSedeAction : createSedeAction;
  const [state, formAction, pending] = useActionState(
    (prev: SedeActionState, fd: FormData) => submitWithUploadGuard(prev, fd, baseAction),
    INITIAL_SEDE_STATE,
  );
  const [logoError, setLogoError] = useState<string | null>(null);
  const [handledSuccess, setHandledSuccess] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  if (state.success !== handledSuccess) {
    setHandledSuccess(state.success);
    if (!sede && state.success) setLogoError(null);
  }

  useEffect(() => {
    if (!sede && state.success) formRef.current?.reset();
  }, [sede, state.success]);

  function selectLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0] ?? null;
    setLogoError(validateImageFileForUpload(file));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    const error = validateImageFormData(formData, 'logo') ?? logoError;
    if (error) {
      setLogoError(error);
      event.currentTarget.querySelector<HTMLInputElement>('#logo')?.focus();
      return;
    }
    setLogoError(null);
    startTransition(() => formAction(formData));
  }

  return (
    <Card className="min-w-0 overflow-hidden p-gutter-lg">
      <form ref={formRef} onSubmit={handleSubmit} className="flex min-w-0 flex-col gap-gutter-md">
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
            onChange={selectLogo}
            aria-invalid={logoError ? true : undefined}
            aria-describedby={logoError ? 'logo-error' : undefined}
            className={`min-w-0 rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink file:mr-3 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-on-primary ${logoError ? 'border-danger' : ''}`}
          />
          {logoError ? (
            <p id="logo-error" role="alert" className="text-body-sm text-danger">
              {logoError}
            </p>
          ) : null}
          <p className="text-body-sm text-ink-2">PNG, JPEG o WebP · máximo 5 MB.</p>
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
