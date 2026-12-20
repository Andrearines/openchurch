'use client';

import { CircleAlert } from 'lucide-react';
import type { FieldErrors, InstallField } from '../domain/install-input';

export const FIELD_LABELS: Record<InstallField, string> = {
  churchName: 'Nombre de la iglesia',
  contactEmail: 'Correo de contacto',
  phone: 'Teléfono',
  currency: 'Moneda',
  timezone: 'Zona horaria',
  logo: 'Logo',
  sedeName: 'Nombre de la sede',
  sedeSlug: 'Identificador de la sede',
  location: 'Ubicación',
  pastorName: 'Nombre del pastor',
  pastorEmail: 'Correo del pastor',
  adminName: 'Tu nombre',
  adminEmail: 'Tu correo',
  adminPassword: 'Contraseña',
  adminPasswordConfirm: 'Confirmar contraseña',
  form: 'Formulario',
};

interface FormErrorSummaryProps {
  errors: FieldErrors;
  stepForField: (field: InstallField) => number;
  onJump: (field: InstallField) => void;
}

export function FormErrorSummary({ errors, stepForField, onJump }: FormErrorSummaryProps) {
  const fields = (Object.keys(errors) as InstallField[]).filter(
    (field) => field !== 'form' && Boolean(errors[field]),
  );
  if (fields.length === 0) return null;

  return (
    <section
      role="alert"
      aria-labelledby="setup-error-summary-title"
      className="flex min-w-0 flex-col gap-gutter-sm rounded-md border border-danger/40 bg-surface-2 p-gutter-md"
    >
      <h3 id="setup-error-summary-title" className="flex items-center gap-gutter-sm text-body-md text-ink">
        <CircleAlert size={18} strokeWidth={1.6} className="shrink-0 text-danger" aria-hidden="true" />
        Revisa estos campos
      </h3>
      <ul className="flex list-disc flex-col gap-gutter-sm pl-gutter-lg">
        {fields.map((field) => (
          <li key={field} className="min-w-0 text-body-sm text-ink-2">
            <a
              href={`#${field}`}
              onClick={(event) => {
                event.preventDefault();
                onJump(field);
              }}
              className="inline-flex min-h-11 items-center text-primary underline hover:text-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {FIELD_LABELS[field]} (paso {stepForField(field) + 1}): {errors[field]}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
