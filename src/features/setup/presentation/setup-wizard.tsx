'use client';

import { useActionState, useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input-field';
import { setupAction, type SetupActionState } from '../actions/setup-action';
import type { InstallField, InstallInput } from '../domain/install-input';
import { CURRENCIES, slugify } from '../domain/install-input';
import { validateLogo } from '../domain/logo';
import { WizardProgress } from './wizard-progress';

const STEPS = [
  'Bienvenida',
  'Tu iglesia',
  'Primera sede',
  'Pastor de la sede',
  'Usuario administrador',
  'Listo',
] as const;

const STEP_FIELDS: readonly (readonly InstallField[])[] = [
  [],
  ['churchName', 'contactEmail', 'currency', 'timezone', 'logo'],
  ['sedeName', 'sedeSlug', 'location'],
  ['pastorName', 'pastorEmail'],
  ['adminName', 'adminEmail', 'adminPassword', 'adminPasswordConfirm'],
  ['form'],
];

const INITIAL_STATE: SetupActionState = { errors: {}, message: null };

const UPLOAD_ERROR =
  'No se pudo enviar el formulario. Comprueba que el logo sea PNG, JPEG o WebP de hasta 2 MB e inténtalo de nuevo.';

function isRedirectError(error: unknown): boolean {
  return (
    error instanceof Error &&
    typeof (error as Error & { digest?: unknown }).digest === 'string' &&
    (error as Error & { digest: string }).digest.startsWith('NEXT_REDIRECT')
  );
}

const INITIAL_VALUES: InstallInput = {
  churchName: '',
  contactEmail: '',
  phone: '',
  currency: 'USD',
  timezone: 'UTC',
  sedeName: '',
  sedeSlug: '',
  location: '',
  pastorName: '',
  pastorEmail: '',
  adminName: '',
  adminEmail: '',
  adminPassword: '',
  adminPasswordConfirm: '',
};

export function SetupWizard() {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<InstallInput>(() => ({
    ...INITIAL_VALUES,
    timezone:
      typeof window === 'undefined'
        ? 'UTC'
        : Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  }));
  const [slugEdited, setSlugEdited] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);

  async function submitWithStepJump(
    previous: SetupActionState,
    formData: FormData,
  ): Promise<SetupActionState> {
    try {
      const next = await setupAction(previous, formData);
      const firstError = Object.keys(next.errors)[0] as InstallField | undefined;
      if (firstError) {
        const target = STEP_FIELDS.findIndex((fields) => fields.includes(firstError));
        if (target >= 0) setStep(target);
      }
      return next;
    } catch (error) {
      if (isRedirectError(error)) throw error;
      return { errors: { form: UPLOAD_ERROR }, message: null };
    }
  }

  const [state, formAction, pending] = useActionState(submitWithStepJump, INITIAL_STATE);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function setField<K extends keyof InstallInput>(field: K, value: InstallInput[K]) {
    setValues((previous) => ({ ...previous, [field]: value }));
  }

  function errorFor(field: InstallField): string | undefined {
    return state.errors[field] ?? (field === 'logo' ? logoError ?? undefined : undefined);
  }

  function handleLogo(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      setPreview(null);
      setLogoError(null);
      return;
    }
    const error = validateLogo({ fileName: file.name, mime: file.type, size: file.size });
    if (error) {
      event.target.value = '';
      setPreview(null);
      setLogoError(error);
      return;
    }
    setLogoError(null);
    setPreview(URL.createObjectURL(file));
  }

  const isLastStep = step === STEPS.length - 1;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-gutter-md py-gutter-xl">
      <Card className="w-full max-w-2xl p-gutter-xl">
        <div className="flex flex-col gap-gutter-lg">
          <div className="flex flex-col items-center gap-gutter-sm text-center">
            <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-md bg-primary text-on-primary font-display text-title-lg">
              O
            </span>
            <h1 className="font-display text-headline-lg text-ink">Bienvenido a OpenChurch</h1>
            <p className="text-body-md text-ink-2">
              Vamos a preparar tu iglesia en unos minutos, con calma y paso a paso.
            </p>
          </div>

          <form action={formAction} className="flex flex-col gap-gutter-lg">
            <WizardProgress steps={STEPS} current={step} />

            <section hidden={step !== 0} aria-label="Bienvenida" className="flex flex-col gap-gutter-md">
              <h2 className="font-display text-headline-md text-ink">Tu comunidad, en un solo lugar</h2>
              <p className="text-body-md text-ink-2">
                Publica prédicas y artículos, organiza eventos y proyectos, y recibe donaciones por
                cuenta bancaria. Todo quedará instalado en tu propio servidor.
              </p>
              <div className="flex flex-wrap gap-gutter-sm">
                <Badge tone="primary">Predicas con audio</Badge>
                <Badge tone="secondary">Varias sedes</Badge>
                <Badge tone="tertiary">Donaciones por cuenta bancaria</Badge>
              </div>
            </section>

            <section hidden={step !== 1} aria-label="Tu iglesia" className="flex flex-col gap-gutter-md">
              <h2 className="font-display text-headline-md text-ink">Tu iglesia</h2>
              <InputField
                label="Nombre de la iglesia"
                name="churchName"
                value={values.churchName}
                onChange={(event) => setField('churchName', event.target.value)}
                error={errorFor('churchName')}
                placeholder="Iglesia Comunidad de Gracia"
                autoComplete="organization"
              />
              <InputField
                label="Correo de contacto"
                name="contactEmail"
                type="email"
                value={values.contactEmail}
                onChange={(event) => setField('contactEmail', event.target.value)}
                error={errorFor('contactEmail')}
                placeholder="hola@tuiglesia.org"
                autoComplete="email"
              />
              <InputField
                label="Teléfono (opcional)"
                name="phone"
                type="tel"
                value={values.phone}
                onChange={(event) => setField('phone', event.target.value)}
                autoComplete="tel"
              />
              <div className="grid gap-gutter-md sm:grid-cols-2">
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-ink">Moneda</span>
                  <select
                    name="currency"
                    value={values.currency}
                    onChange={(event) => setField('currency', event.target.value)}
                    className="rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    {CURRENCIES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                  {errorFor('currency') ? (
                    <span role="alert" className="text-body-sm text-danger">
                      {errorFor('currency')}
                    </span>
                  ) : null}
                </label>
                <InputField
                  label="Zona horaria"
                  name="timezone"
                  value={values.timezone}
                  onChange={(event) => setField('timezone', event.target.value)}
                  error={errorFor('timezone')}
                  hint="La detectamos automáticamente; puedes cambiarla."
                  suppressHydrationWarning
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="logo" className="text-label-md text-ink">
                  Logo (recomendado)
                </label>
                <input
                  id="logo"
                  name="logo"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogo}
                  className="rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink file:mr-3 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-on-primary"
                />
                <p className="text-body-sm text-ink-2">PNG, JPEG o WebP · máximo 2 MB. SVG no compatible.</p>
                {errorFor('logo') ? (
                  <p role="alert" className="text-body-sm text-danger">
                    {errorFor('logo')}
                  </p>
                ) : null}
                {preview ? (
                  <div
                    role="img"
                    aria-label="Vista previa del logo"
                    className="h-16 w-16 rounded border border-line bg-surface bg-cover bg-center"
                    style={{ backgroundImage: `url(${preview})` }}
                  />
                ) : null}
              </div>
            </section>

            <section hidden={step !== 2} aria-label="Primera sede" className="flex flex-col gap-gutter-md">
              <h2 className="font-display text-headline-md text-ink">Primera sede</h2>
              <InputField
                label="Nombre de la sede"
                name="sedeName"
                value={values.sedeName}
                onChange={(event) => {
                  const name = event.target.value;
                  setValues((previous) => ({
                    ...previous,
                    sedeName: name,
                    sedeSlug: slugEdited ? previous.sedeSlug : slugify(name),
                  }));
                }}
                error={errorFor('sedeName')}
                placeholder="Templo principal"
              />
              <InputField
                label="Identificador de la sede"
                name="sedeSlug"
                value={values.sedeSlug}
                onChange={(event) => {
                  setSlugEdited(true);
                  setField('sedeSlug', event.target.value);
                }}
                error={errorFor('sedeSlug')}
                hint="Se usará en la dirección /web/tu-sede. Minúsculas, números y guiones."
              />
              <InputField
                label="Ubicación (opcional)"
                name="location"
                value={values.location}
                onChange={(event) => setField('location', event.target.value)}
                error={errorFor('location')}
                placeholder="Ciudad, barrio o dirección"
              />
            </section>

            <section hidden={step !== 3} aria-label="Pastor de la sede" className="flex flex-col gap-gutter-md">
              <h2 className="font-display text-headline-md text-ink">Pastor de la sede</h2>
              <InputField
                label="Nombre del pastor"
                name="pastorName"
                value={values.pastorName}
                onChange={(event) => setField('pastorName', event.target.value)}
                error={errorFor('pastorName')}
                autoComplete="name"
              />
              <InputField
                label="Correo del pastor"
                name="pastorEmail"
                type="email"
                value={values.pastorEmail}
                onChange={(event) => setField('pastorEmail', event.target.value)}
                error={errorFor('pastorEmail')}
                hint="Queda asignado a la sede. Más adelante podrás invitarlo como usuario."
              />
            </section>

            <section hidden={step !== 4} aria-label="Usuario administrador" className="flex flex-col gap-gutter-md">
              <h2 className="font-display text-headline-md text-ink">Usuario administrador</h2>
              <p className="text-body-sm text-ink-2">
                Serás el único superadministrador global. Tu contraseña se guarda de forma segura.
              </p>
              <InputField
                label="Tu nombre"
                name="adminName"
                value={values.adminName}
                onChange={(event) => setField('adminName', event.target.value)}
                error={errorFor('adminName')}
                autoComplete="name"
              />
              <InputField
                label="Tu correo"
                name="adminEmail"
                type="email"
                value={values.adminEmail}
                onChange={(event) => setField('adminEmail', event.target.value)}
                error={errorFor('adminEmail')}
                autoComplete="email"
              />
              <InputField
                label="Contraseña"
                name="adminPassword"
                type="password"
                value={values.adminPassword}
                onChange={(event) => setField('adminPassword', event.target.value)}
                error={errorFor('adminPassword')}
                hint="Al menos 8 caracteres."
                autoComplete="new-password"
              />
              <InputField
                label="Confirmar contraseña"
                name="adminPasswordConfirm"
                type="password"
                value={values.adminPasswordConfirm}
                onChange={(event) => setField('adminPasswordConfirm', event.target.value)}
                error={errorFor('adminPasswordConfirm')}
                autoComplete="new-password"
              />
            </section>

            <section hidden={step !== 5} aria-label="Listo" className="flex flex-col gap-gutter-md">
              <h2 className="font-display text-headline-md text-ink">Todo listo</h2>
              <p className="text-body-md text-ink-2">
                Revisa el resumen y termina la instalación. Podrás cambiar estos datos más adelante.
              </p>
              <dl className="grid gap-gutter-sm rounded border border-line bg-surface-2 p-gutter-md text-body-md">
                <div className="flex justify-between gap-gutter-md">
                  <dt className="text-ink-2">Iglesia</dt>
                  <dd className="text-ink">{values.churchName || '—'}</dd>
                </div>
                <div className="flex justify-between gap-gutter-md">
                  <dt className="text-ink-2">Sede</dt>
                  <dd className="text-ink">{values.sedeName || '—'}</dd>
                </div>
                <div className="flex justify-between gap-gutter-md">
                  <dt className="text-ink-2">Pastor</dt>
                  <dd className="text-ink">{values.pastorName || '—'}</dd>
                </div>
                <div className="flex justify-between gap-gutter-md">
                  <dt className="text-ink-2">Administrador</dt>
                  <dd className="text-ink">{values.adminEmail || '—'}</dd>
                </div>
              </dl>
            </section>

            {state.message ? (
              <p role="status" className="text-body-sm text-tertiary">
                {state.message}
              </p>
            ) : null}
            {errorFor('form') ? (
              <p role="alert" className="rounded border border-danger/30 bg-surface-2 p-gutter-md text-body-sm text-danger">
                {errorFor('form')}
              </p>
            ) : null}

            <div className="flex items-center justify-between border-t border-line pt-gutter-md">
              <Button
                variant="ghost"
                onClick={() => setStep((previous) => Math.max(0, previous - 1))}
                disabled={step === 0 || pending}
              >
                Atrás
              </Button>
              {isLastStep ? (
                <Button type="submit" disabled={pending}>
                  {pending ? 'Instalando…' : 'Instalar OpenChurch'}
                </Button>
              ) : (
                <Button onClick={() => setStep((previous) => Math.min(STEPS.length - 1, previous + 1))}>
                  Continuar
                </Button>
              )}
            </div>
          </form>
        </div>
      </Card>
    </main>
  );
}
