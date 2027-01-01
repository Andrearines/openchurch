'use client';

import { Button } from '@/components/ui/button';
import { FormSection } from '@/components/ui/form-section';
import { InputField } from '@/components/ui/input-field';
import { startTransition, useActionState, type FormEvent } from 'react';
import { INITIAL_SETTINGS_STATE } from '../actions/site-action-states';
import { updateSiteSettingsAction } from '../actions/site-settings-action';
import type { SedeSiteSettings } from '../domain/sede-site-settings';

interface SedeSiteSettingsFormProps {
  settings: SedeSiteSettings;
  sedeName: string;
}

export function SedeSiteSettingsForm({ settings, sedeName }: SedeSiteSettingsFormProps) {
  const [state, action, pending] = useActionState(
    updateSiteSettingsAction,
    INITIAL_SETTINGS_STATE,
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    startTransition(() => action(new FormData(event.currentTarget)));
  }

  return (
    <FormSection
      title="Configuración del sitio de esta sede"
      description="Nombre visible, correo y teléfono propios de esta sede. Si dejas un campo vacío, se usa el respaldo que se indica."
    >
      <form onSubmit={handleSubmit} className="flex min-w-0 flex-col gap-gutter-md">
        <div className="grid min-w-0 gap-gutter-md sm:grid-cols-2">
          <InputField
            label="Nombre visible del sitio (opcional)"
            name="name"
            defaultValue={settings.siteTitle ?? ''}
            hint={`Si lo dejas vacío, usaremos «${sedeName}» como nombre de la sede.`}
          />
          <InputField
            label="Correo de contacto (opcional)"
            name="contactEmail"
            type="email"
            defaultValue={settings.contactEmail ?? ''}
            hint="Si lo dejas vacío, se muestra el correo global de la iglesia."
          />
          <InputField
            label="Teléfono (opcional)"
            name="phone"
            type="tel"
            defaultValue={settings.phone ?? ''}
            hint="Si lo dejas vacío, se muestra el teléfono global de la iglesia."
          />
        </div>

        <Button type="submit" disabled={pending}>
          {pending ? 'Guardando…' : 'Guardar cambios'}
        </Button>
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
    </FormSection>
  );
}
