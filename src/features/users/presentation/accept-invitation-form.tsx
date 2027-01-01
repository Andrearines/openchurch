'use client';

import { startTransition, useActionState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { PasswordField } from '@/components/ui/password-field';
import { INITIAL_ACCEPT_STATE } from '../actions/user-action-states';
import { acceptInvitationAction } from '../actions/user-actions';

interface AcceptInvitationFormProps {
  token: string;
  name: string;
  email: string;
}

export function AcceptInvitationForm({ token, name, email }: AcceptInvitationFormProps) {
  const [state, action, pending] = useActionState(acceptInvitationAction, INITIAL_ACCEPT_STATE);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    startTransition(() => action(new FormData(event.currentTarget)));
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-w-0 flex-col gap-gutter-md">
      <input type="hidden" name="token" value={token} />
      <p className="min-w-0 break-words text-body-sm text-ink-2">
        Activando la cuenta de {name} ({email}).
      </p>
      <PasswordField
        label="Contraseña"
        name="password"
        autoComplete="new-password"
        hint="Al menos 8 caracteres."
        required
      />
      <PasswordField
        label="Confirmar contraseña"
        name="passwordConfirm"
        autoComplete="new-password"
        required
        revealLabel="Mostrar confirmación de contraseña"
        hideLabel="Ocultar confirmación de contraseña"
      />
      {state.error ? (
        <p role="alert" className="text-body-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" pending={pending}>
        {pending ? 'Activando…' : 'Activar mi cuenta'}
      </Button>
    </form>
  );
}
