'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { InputField } from './input-field';

type PasswordFieldProps = Omit<ComponentProps<typeof InputField>, 'type' | 'trailing'> & {
  revealLabel?: string;
  hideLabel?: string;
};

export function PasswordField({
  revealLabel = 'Mostrar contraseña',
  hideLabel = 'Ocultar contraseña',
  ...inputProps
}: PasswordFieldProps) {
  const [revealed, setRevealed] = useState(false);

  return (
    <InputField
      {...inputProps}
      type={revealed ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          onClick={() => setRevealed((current) => !current)}
          aria-label={revealed ? hideLabel : revealLabel}
          aria-pressed={revealed}
          className="flex h-11 w-11 items-center justify-center rounded text-ink-2 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {revealed ? (
            <EyeOff size={18} strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <Eye size={18} strokeWidth={1.6} aria-hidden="true" />
          )}
        </button>
      }
    />
  );
}
