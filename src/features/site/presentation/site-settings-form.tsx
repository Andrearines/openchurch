'use client';

import { CURRENCIES } from '@/features/setup/domain/install-input';
import { validateImageFileForUpload, validateImageFormData, IMAGE_TOO_LARGE_ERROR } from '@/lib/upload-limits';
import { startTransition, useActionState, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { FormSection } from '@/components/ui/form-section';
import { InputField } from '@/components/ui/input-field';
import { updateSiteSettingsAction } from '../actions/site-settings-action';
import { INITIAL_SETTINGS_STATE, type SiteSettingsActionState } from '../actions/site-action-states';
import { siteSettingsLogoUrl, type SiteSettings } from '../domain/site-settings';

const UPLOAD_ERROR = 'No se pudo enviar el formulario. Comprueba que el logo sea PNG, JPEG o WebP de hasta 5 MB e inténtalo de nuevo.';

function isRedirectError(error: unknown): boolean {
  return (
    error instanceof Error &&
    typeof (error as Error & { digest?: unknown }).digest === 'string' &&
    (error as Error & { digest: string }).digest.startsWith('NEXT_REDIRECT')
  );
}

async function submitWithUploadGuard(
  previous: SiteSettingsActionState,
  formData: FormData,
): Promise<SiteSettingsActionState> {
  try {
    return await updateSiteSettingsAction(previous, formData);
  } catch (error) {
    if (isRedirectError(error)) throw error;
    const message = error instanceof Error ? error.message : '';
    if (message.includes('Body exceeded') || message.includes('413')) {
      return { error: IMAGE_TOO_LARGE_ERROR, success: null };
    }
    return { error: UPLOAD_ERROR, success: null };
  }
}

export function SiteSettingsForm({ settings }: { settings: SiteSettings }) {
  const [state, action, pending] = useActionState(
    submitWithUploadGuard,
    INITIAL_SETTINGS_STATE,
  );
  const [preview, setPreview] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [handledSuccess, setHandledSuccess] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  if (state.success !== handledSuccess) {
    setHandledSuccess(state.success);
    if (state.success) {
      setPreview(null);
      setLogoError(null);
    }
  }

  useEffect(() => {
    if (state.success && logoInputRef.current) logoInputRef.current.value = '';
  }, [state.success]);

  function selectLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0] ?? null;
    if (preview) URL.revokeObjectURL(preview);
    const error = validateImageFileForUpload(file);
    if (error) {
      setLogoError(error);
      setPreview(null);
      return;
    }
    setLogoError(null);
    setPreview(file ? URL.createObjectURL(file) : null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    const error = validateImageFormData(formData, 'logo') ?? logoError;
    if (error) {
      setLogoError(error);
      return;
    }
    setLogoError(null);
    startTransition(() => action(formData));
  }

  return (
    <FormSection
      title="Configuración global del sitio público"
      description="Nombre, correo, teléfono, moneda, zona horaria y logo de toda la iglesia. Son globales: cada sede puede personalizar sus propios textos e imágenes, pero el logo, la moneda y la zona horaria solo se cambian aquí."
    >
      <form onSubmit={handleSubmit} className="flex min-w-0 flex-col gap-gutter-md">
        <div className="grid min-w-0 gap-gutter-md sm:grid-cols-2">
          <InputField
            label="Nombre de la iglesia"
            name="name"
            defaultValue={settings.name}
            required
          />
          <InputField
            label="Correo de contacto"
            name="contactEmail"
            type="email"
            defaultValue={settings.contactEmail}
            required
          />
          <InputField
            label="Teléfono (opcional)"
            name="phone"
            type="tel"
            defaultValue={settings.phone ?? ''}
          />
          <label className="flex min-w-0 flex-col gap-1.5">
            <span className="text-label-md text-ink">Moneda</span>
            <select
              name="currency"
              defaultValue={settings.currency}
              className="min-w-0 rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink transition-colors duration-state-change ease-state-change focus:border-primary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary"
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
          <InputField
            label="Zona horaria"
            name="timezone"
            defaultValue={settings.timezone}
            hint="La usamos para mostrar tus horarios con claridad."
            required
          />
        </div>

        <div className="flex min-w-0 flex-col gap-gutter-sm">
          <label htmlFor="logo" className="text-label-md text-ink">
            Logo (PNG, JPEG o WebP de hasta 5 MB)
          </label>
          <input
            ref={logoInputRef}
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
          <div className="flex min-w-0 flex-wrap items-center gap-gutter-md">
            {siteSettingsLogoUrl(settings) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={siteSettingsLogoUrl(settings)!}
                alt="Logo actual"
                className="h-16 w-16 rounded border border-line object-cover"
              />
            ) : null}
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={preview}
                alt="Vista previa del logo"
                className="h-16 w-16 rounded border border-line object-cover"
              />
            ) : null}
          </div>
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
