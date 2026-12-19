'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import { useState } from 'react';
import {
  setPrimaryAccountAction,
  toggleAccountActiveAction,
  type AccountActionState,
} from '../actions/bank-account-actions';
import { accountTypeLabel, type BankAccount } from '../domain/bank-account';
import { BankAccountForm } from './bank-account-form';

type Action = (
  previous: AccountActionState,
  formData: FormData,
) => Promise<AccountActionState>;

function run(action: Action) {
  return (formData: FormData) => {
    void action({ error: null, success: null }, formData);
  };
}

export function AccountsPanel({
  accounts,
  sedeId,
  canManage,
}: {
  accounts: readonly BankAccount[];
  sedeId: string;
  canManage: boolean;
}) {
  const [editing, setEditing] = useState<BankAccount | null>(null);

  return (
    <section className="flex min-w-0 flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <SectionHeader
          title="Cuentas bancarias"
          count={accounts.length}
          description="Solo cuentas de esta sede; no existe cuenta global."
        />
        {canManage ? (
          <Button type="button" onClick={() => setEditing(null)}>Añadir cuenta</Button>
        ) : null}
      </div>

      {accounts.length === 0 ? (
        <Card className="p-gutter-md text-body-md text-ink-2">
          Todavía no hay cuentas registradas para esta sede.
        </Card>
      ) : (
        <ul className="flex min-w-0 flex-col gap-gutter-sm">
          {accounts.map((account) => (
            <li key={account.id} className="min-w-0">
              <Card className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-md p-gutter-md">
                <div className="min-w-0">
                  <p className="min-w-0 break-words text-title-md text-ink">
                    {account.bankName} · {accountTypeLabel(account.accountType)}
                  </p>
                  <p className="min-w-0 break-all text-body-md tabular-nums text-ink">
                    {account.accountNumber}
                  </p>
                  <p className="min-w-0 break-words text-body-sm text-ink-2">
                    Titular: {account.holder}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  {account.isPrimary ? <Badge tone="primary">Principal</Badge> : null}
                  {account.active ? (
                    <Badge tone="neutral" className="bg-success text-on-success">Activa</Badge>
                  ) : (
                    <Badge tone="neutral">Inactiva</Badge>
                  )}
                  {canManage ? (
                    <>
                      {!account.isPrimary ? (
                        <form action={run(setPrimaryAccountAction)}>
                          <input type="hidden" name="accountId" value={account.id} />
                          <input type="hidden" name="sedeId" value={sedeId} />
                          <Button type="submit" variant="secondary">Hacer principal</Button>
                        </form>
                      ) : null}
                      <form action={run(toggleAccountActiveAction)}>
                        <input type="hidden" name="accountId" value={account.id} />
                        <input type="hidden" name="sedeId" value={sedeId} />
                        <input type="hidden" name="active" value={account.active ? '' : 'on'} />
                        <Button type="submit" variant="ghost">
                          {account.active ? 'Desactivar' : 'Activar'}
                        </Button>
                      </form>
                      <Button type="button" variant="ghost" onClick={() => setEditing(account)}>
                        Editar
                      </Button>
                    </>
                  ) : null}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {canManage ? (
        <div className="flex min-w-0 flex-col gap-gutter-sm">
          <h2 className="font-display text-headline-md text-ink">
            {editing ? 'Editar cuenta' : 'Nueva cuenta'}
          </h2>
          <BankAccountForm
            key={editing?.id ?? 'nueva'}
            sedeId={sedeId}
            account={editing ?? undefined}
            onDone={editing ? () => setEditing(null) : undefined}
          />
        </div>
      ) : null}
    </section>
  );
}
