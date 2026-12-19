'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/input-field';
import { acceptInvitationAction, INITIAL_ACCEPT_STATE } from '../actions/user-actions';

interface AcceptInvitationFormProps {
  token: string;
  name: string;
  email: string;
}

export function AcceptInvitationForm({ token, name, email }: AcceptInvitationFormProps) {
  const [state, action, pending] = useActionState(acceptInvitationAction, INITIAL_ACCEPT_STATE);

  return (
    <form action={action} className="flex min-w-0 flex-col gap-gutter-md">
      <input type="hidden" name="token" value={token} />
      <p className="min-w-0 break-words text-body-sm text-ink-2">
        Activando la cuenta de {name} ({email}).
      </p>
      <InputField
        label="Contraseña"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="Al menos 8 caracteres."
        required
      />
      <InputField
        label="Confirmar contraseña"
        name="passwordConfirm"
        type="password"
        autoComplete="new-password"
        required
      />
      {state.error ? (
        <p role="alert" className="text-body-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? 'Activando…' : 'Activar mi cuenta'}
      </Button>
    </form>
  );
}
