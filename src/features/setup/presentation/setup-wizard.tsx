'use client';

import { ArrowLeft, ArrowRight, Church } from 'lucide-react';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input-field';
import { PasswordField } from '@/components/ui/password-field';
import { setupAction, type SetupActionState } from '../actions/setup-action';
import type { InstallField, InstallInput } from '../domain/install-input';
import { CURRENCIES, slugify } from '../domain/install-input';
import { validateLogo } from '../domain/logo';
import { FormErrorSummary } from './form-error-summary';
import { LogoDropzone, type LogoSelection } from './logo-dropzone';
import { WizardProgress } from './wizard-progress';
import { WizardStepPanel } from './wizard-step';

const STEPS = [
  'Bienvenida',
  'Tu iglesia',
  'Primera sede',
  'Pastor de la sede',
  'Usuario administrador',
  'Listo',
] as const;

const STEP_HEADINGS = [
  'Tu comunidad, en un solo lugar',
  'Tu iglesia',
  'Primera sede',
  'Pastor de la sede',
  'Usuario administrador',
  'Todo listo',
] as const;

const STEP_FIELDS: readonly (readonly InstallField[])[] = [
  [],
  ['churchName', 'contactEmail', 'phone', 'currency', 'timezone', 'logo'],
  ['sedeName', 'sedeSlug', 'location'],
  ['pastorName', 'pastorEmail'],
  ['adminName', 'adminEmail', 'adminPassword', 'adminPasswordConfirm'],
  ['form'],
];

const INITIAL_STATE: SetupActionState = { errors: {}, message: null };

const UPLOAD_ERROR =
  'No se pudo enviar el formulario. Comprueba que el logo sea PNG, JPEG o WebP de hasta 5 MB e inténtalo de nuevo.';

function stepForField(field: InstallField): number {
  const index = STEP_FIELDS.findIndex((fields) => fields.includes(field));
  return index < 0 ? 0 : index;
}

function headingId(step: number): string {
  return `setup-step-heading-${step}`;
}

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
  const reduceMotion = useReducedMotion() ?? false;
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [values, setValues] = useState<InstallInput>(() => ({
    ...INITIAL_VALUES,
    timezone:
      typeof window === 'undefined'
        ? 'UTC'
        : Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  }));
  const [slugEdited, setSlugEdited] = useState(false);
  const [logo, setLogo] = useState<LogoSelection | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);

  const stepRef = useRef(step);
  const pendingFocusRef = useRef<string | null>(null);
  const firstShowRef = useRef(true);
  const previewUrlRef = useRef<string | null>(null);

  function releasePreview() {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }

  useEffect(() => () => releasePreview(), []);

  function jumpTo(target: number, focusField: InstallField | null) {
    if (target < 0 || target >= STEPS.length) return;
    if (target === stepRef.current) {
      if (focusField) document.getElementById(focusField)?.focus();
      return;
    }
    setDirection(target > stepRef.current ? 1 : -1);
    pendingFocusRef.current = focusField;
    stepRef.current = target;
    setStep(target);
  }

  function handleStepShown(id: string) {
    const requested = pendingFocusRef.current;
    if (requested) {
      pendingFocusRef.current = null;
      document.getElementById(requested)?.focus();
      return;
    }
    if (firstShowRef.current) {
      firstShowRef.current = false;
      return;
    }
    document.getElementById(id)?.focus();
  }

  async function submitWithStepJump(
    previous: SetupActionState,
    formData: FormData,
  ): Promise<SetupActionState> {
    try {
      const next = await setupAction(previous, formData);
      const firstError = (Object.keys(next.errors) as InstallField[])[0];
      if (firstError) jumpTo(stepForField(firstError), firstError === 'form' ? null : firstError);
      return next;
    } catch (error) {
      if (isRedirectError(error)) throw error;
      return { errors: { form: UPLOAD_ERROR }, message: null };
    }
  }

  const [state, formAction, pending] = useActionState(submitWithStepJump, INITIAL_STATE);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    for (const [field, value] of Object.entries(values)) {
      if (typeof value === 'string' && !formData.has(field)) formData.set(field, value);
    }
    if (logo) formData.set('logo', logo.file);
    startTransition(() => formAction(formData));
  }

  function setField<K extends keyof InstallInput>(field: K, value: InstallInput[K]) {
    setValues((previous) => ({ ...previous, [field]: value }));
  }

  function errorFor(field: InstallField): string | undefined {
    return state.errors[field] ?? (field === 'logo' ? logoError ?? undefined : undefined);
  }

  function handleLogoFile(file: File): string | null {
    const error = validateLogo({ fileName: file.name, mime: file.type, size: file.size });
    releasePreview();
    if (error) {
      setLogo(null);
      setLogoError(error);
      return error;
    }
    const preview = URL.createObjectURL(file);
    previewUrlRef.current = preview;
    setLogo({ file, name: file.name, preview });
    setLogoError(null);
    return null;
  }

  function clearLogo() {
    releasePreview();
    setLogo(null);
    setLogoError(null);
  }

  const isLastStep = step === STEPS.length - 1;

  function renderStep(current: number) {
    const heading = (
      <h2
        id={headingId(current)}
        tabIndex={-1}
        className="rounded font-display text-headline-md text-ink focus:ring-2 focus:ring-primary"
      >
        {STEP_HEADINGS[current]}
      </h2>
    );

    switch (current) {
      case 0:
        return (
          <>
            {heading}
            <p className="text-body-md text-ink-2">
              Publica prédicas y artículos, organiza eventos y proyectos, y recibe donaciones por
              cuenta bancaria. Todo quedará instalado en tu propio servidor.
            </p>
            <div className="flex flex-wrap gap-gutter-sm">
              <Badge tone="primary">Predicas con audio</Badge>
              <Badge tone="secondary">Varias sedes</Badge>
              <Badge tone="tertiary">Donaciones por cuenta bancaria</Badge>
            </div>
          </>
        );
      case 1:
        return (
          <>
            {heading}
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
                  className="min-h-11 rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary"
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
            <LogoDropzone value={logo} error={errorFor('logo')} onFile={handleLogoFile} onClear={clearLogo} />
          </>
        );
      case 2:
        return (
          <>
            {heading}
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
          </>
        );
      case 3:
        return (
          <>
            {heading}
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
          </>
        );
      case 4:
        return (
          <>
            {heading}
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
            <PasswordField
              label="Contraseña"
              name="adminPassword"
              value={values.adminPassword}
              onChange={(event) => setField('adminPassword', event.target.value)}
              error={errorFor('adminPassword')}
              hint="Al menos 8 caracteres."
              autoComplete="new-password"
            />
            <PasswordField
              label="Confirmar contraseña"
              name="adminPasswordConfirm"
              value={values.adminPasswordConfirm}
              onChange={(event) => setField('adminPasswordConfirm', event.target.value)}
              error={errorFor('adminPasswordConfirm')}
              autoComplete="new-password"
              revealLabel="Mostrar confirmación de contraseña"
              hideLabel="Ocultar confirmación de contraseña"
            />
          </>
        );
      default:
        return (
          <>
            {heading}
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
          </>
        );
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-gutter-md py-gutter-xl">
      <Card className="w-full max-w-2xl p-gutter-xl">
        <div className="flex flex-col gap-gutter-lg">
          <header className="flex flex-col items-center gap-gutter-sm text-center">
            <span
              aria-hidden="true"
              className="flex h-12 w-12 items-center justify-center rounded-md bg-primary text-on-primary"
            >
              <Church size={28} strokeWidth={1.8} />
            </span>
            <h1 className="font-display text-headline-lg text-ink">Bienvenido a OpenChurch</h1>
            <p className="text-body-md text-ink-2">
              Vamos a preparar tu iglesia en unos minutos, con calma y paso a paso.
            </p>
          </header>

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-lg">
            <WizardProgress steps={STEPS} current={step} />
            <FormErrorSummary
              errors={state.errors}
              stepForField={stepForField}
              onJump={(field) => jumpTo(stepForField(field), field === 'form' ? null : field)}
            />
            <AnimatePresence mode="wait" custom={direction} initial={false}>
              <WizardStepPanel
                key={step}
                headingId={headingId(step)}
                label={STEPS[step]}
                direction={direction}
                reduceMotion={reduceMotion}
                onShow={handleStepShown}
              >
                {renderStep(step)}
              </WizardStepPanel>
            </AnimatePresence>

            {state.message ? (
              <p role="status" className="text-body-sm text-tertiary">
                {state.message}
              </p>
            ) : null}
            {state.errors.form ? (
              <p role="alert" className="rounded border border-danger/30 bg-surface-2 p-gutter-md text-body-sm text-danger">
                {state.errors.form}
              </p>
            ) : null}

            <div className="flex items-center justify-between border-t border-line pt-gutter-md">
              <Button
                variant="ghost"
                onClick={() => jumpTo(step - 1, null)}
                disabled={step === 0 || pending}
              >
                <ArrowLeft size={18} strokeWidth={1.6} aria-hidden="true" />
                Atrás
              </Button>
              {isLastStep ? (
                <Button type="submit" pending={pending}>
                  {pending ? 'Instalando…' : 'Instalar OpenChurch'}
                </Button>
              ) : (
                <Button onClick={() => jumpTo(step + 1, null)}>
                  Continuar
                  <ArrowRight size={18} strokeWidth={1.6} aria-hidden="true" />
                </Button>
              )}
            </div>
          </form>
        </div>
      </Card>
    </main>
  );
}
