'use client';

import { Church } from 'lucide-react';
import { startTransition, useActionState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input-field';
import { PasswordField } from '@/components/ui/password-field';
import { signInAction, type LoginActionState } from '../actions/auth-actions';

const INITIAL_STATE: LoginActionState = { error: null };

export function LoginForm() {
  const [state, action, pending] = useActionState(signInAction, INITIAL_STATE);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    startTransition(() => action(new FormData(event.currentTarget)));
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-gutter-md py-gutter-xl">
      <Card className="w-full max-w-md p-gutter-xl">
        <div className="flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-sm text-center">
            <span
              aria-hidden="true"
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-primary text-on-primary"
            >
              <Church size={28} strokeWidth={1.8} />
            </span>
            <h1 className="font-display text-headline-lg text-ink">Bienvenido de nuevo</h1>
            <p className="text-body-md text-ink-2">
              Entra con el correo y la contraseña de tu iglesia.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
            <InputField
              label="Correo electrónico"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="admin@tuiglesia.org"
              required
            />
            <PasswordField
              label="Contraseña"
              name="password"
              autoComplete="current-password"
              required
            />
            {state.error ? (
              <p role="alert" className="text-body-sm text-danger">
                {state.error}
              </p>
            ) : null}
            <Button type="submit" pending={pending}>
              {pending ? 'Entrando…' : 'Iniciar sesión'}
            </Button>
          </form>
        </div>
      </Card>
    </main>
  );
}
