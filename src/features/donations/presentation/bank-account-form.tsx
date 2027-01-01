'use client';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input-field';
import { startTransition, useActionState, useEffect, useRef, type FormEvent } from 'react';
import { createAccountAction, updateAccountAction } from '../actions/bank-account-actions';
import type { AccountActionState } from '../actions/donation-action-states';
import { accountTypeLabel, type BankAccount } from '../domain/bank-account';

const INITIAL: AccountActionState = { error: null, success: null };

export function BankAccountForm({
  sedeId,
  account,
  onDone,
}: {
  sedeId: string;
  account?: BankAccount;
  onDone?: () => void;
}) {
  const [state, action, pending] = useActionState(
    account ? updateAccountAction : createAccountAction,
    INITIAL,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!account && state.success) formRef.current?.reset();
  }, [account, state.success]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    startTransition(() => action(new FormData(event.currentTarget)));
  }

  return (
    <Card className="min-w-0 p-gutter-lg">
      <form ref={formRef} onSubmit={handleSubmit} className="flex min-w-0 flex-col gap-gutter-md">
        <input type="hidden" name="sedeId" value={sedeId} />
        {account ? <input type="hidden" name="accountId" value={account.id} /> : null}
        <div className="grid min-w-0 gap-gutter-md sm:grid-cols-2">
          <InputField
            label="Banco"
            name="bankName"
            defaultValue={account?.bankName}
            placeholder="Banco Ejemplo"
            required
          />
          <label className="flex min-w-0 flex-col gap-1.5">
            <span className="text-label-md text-ink">Tipo de cuenta</span>
            <select
              name="accountType"
              defaultValue={account?.accountType ?? 'ahorros'}
              className="rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink focus:border-primary focus:outline-none"
            >
              <option value="ahorros">{accountTypeLabel('ahorros')}</option>
              <option value="corriente">{accountTypeLabel('corriente')}</option>
            </select>
          </label>
          <InputField
            label="Número de cuenta"
            name="accountNumber"
            defaultValue={account?.accountNumber}
            hint="4 a 34 dígitos, espacios o guiones."
            required
          />
          <InputField
            label="Titular"
            name="holder"
            defaultValue={account?.holder}
            required
          />
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-gutter-md">
          <label className="flex items-center gap-gutter-sm text-body-md text-ink">
            <input type="checkbox" name="isPrimary" defaultChecked={account?.isPrimary ?? false} />
            Cuenta principal
          </label>
          <label className="flex items-center gap-gutter-sm text-body-md text-ink">
            <input type="checkbox" name="active" defaultChecked={account?.active ?? true} />
            Cuenta activa
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <Button type="submit" disabled={pending}>
            {pending ? 'Guardando…' : account ? 'Guardar cambios' : 'Añadir cuenta'}
          </Button>
          {onDone ? (
            <Button type="button" variant="ghost" onClick={onDone} disabled={pending}>
              Cancelar
            </Button>
          ) : null}
        </div>
        {state.error ? <p role="alert" className="text-body-sm text-danger">{state.error}</p> : null}
        {state.success ? <p role="status" className="text-body-sm text-success">{state.success}</p> : null}
      </form>
    </Card>
  );
}
