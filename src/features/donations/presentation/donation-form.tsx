'use client';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input-field';
import { startTransition, useActionState, type FormEvent } from 'react';
import type { PublicDonationActionState } from '../actions/donation-action-states';
import { submitDonationAction } from '../actions/public-donation-actions';
import type { BankAccount } from '../domain/bank-account';

const INITIAL: PublicDonationActionState = { status: 'idle', message: '' };

export function DonationForm({
  sedeSlug,
  accounts,
  currency,
}: {
  sedeSlug: string;
  accounts: readonly BankAccount[];
  currency: string;
}) {
  const [state, action, pending] = useActionState(submitDonationAction, INITIAL);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    startTransition(() => action(new FormData(event.currentTarget)));
  }

  if (state.status === 'success') {
    return (
      <Card className="flex min-w-0 flex-col gap-gutter-sm border-success p-gutter-lg">
        <h2 className="font-display text-headline-md text-ink">Gracias por tu ofrenda</h2>
        <p role="status" className="min-w-0 break-words text-body-md text-ink">
          {state.message}
        </p>
        <p className="text-body-sm text-ink-2">
          Tu ofrenda está pendiente: nadie te cobrará en línea.
        </p>
      </Card>
    );
  }

  return (
    <Card className="flex min-w-0 flex-col gap-gutter-md p-gutter-lg">
      <div className="flex min-w-0 flex-col gap-gutter-xs">
        <h2 className="font-display text-headline-md text-ink">Ya aporté</h2>
        <p className="min-w-0 break-words text-body-sm text-ink-2">
          Registra aquí lo que ya transferiste a una de las cuentas de la sede. Tu ofrenda quedará
          pendiente hasta que la iglesia la confirme.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex min-w-0 flex-col gap-gutter-md">
        <input type="hidden" name="sedeSlug" value={sedeSlug} />

        <InputField
          label="Tu nombre"
          name="donorName"
          autoComplete="name"
          placeholder="Nombre y apellido"
          required
        />

        <InputField
          label={`Monto en ${currency}`}
          name="amount"
          inputMode="decimal"
          placeholder="25.50"
          hint="Escribe el monto con punto decimal, sin símbolos."
          trailing={currency}
          required
        />

        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="bankAccountId" className="text-label-md text-ink">
            Cuenta a la que transferiste
          </label>
          <select
            id="bankAccountId"
            name="bankAccountId"
            required
            className="w-full rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink transition-colors duration-state-change ease-state-change focus:border-primary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary"
          >
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.bankName} · {account.accountNumber}
              </option>
            ))}
          </select>
        </div>

        <InputField label="Nota (opcional)" name="note" placeholder="Un mensaje breve" />

        {state.status === 'error' ? (
          <p role="alert" className="text-body-sm text-danger">
            {state.message}
          </p>
        ) : null}

        <Button type="submit" disabled={pending}>
          {pending ? 'Registrando…' : 'Registrar mi ofrenda'}
        </Button>

        <p className="text-body-sm text-ink-2">
          No hay cobro con tarjeta ni pasarelas de pago: solo registramos la transferencia que ya
          realizaste.
        </p>
      </form>
    </Card>
  );
}
