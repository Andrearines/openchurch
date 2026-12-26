'use client';

import { Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { SectionHeader } from '@/components/ui/section-header';
import { useEffect, useRef, useState, useTransition } from 'react';
import {
  deleteAccountAction,
  setPrimaryAccountAction,
  toggleAccountActiveAction,
} from '../actions/bank-account-actions';
import {
  INITIAL_ACCOUNT_DELETE_STATE,
  type AccountActionState,
} from '../actions/donation-action-states';
import { accountTypeLabel, type BankAccount } from '../domain/bank-account';
import { BankAccountForm } from './bank-account-form';

type Action = (
  previous: AccountActionState,
  formData: FormData,
) => Promise<AccountActionState>;

const DELETE_ACCOUNT_FALLBACK = 'No se pudo eliminar la cuenta. Inténtalo de nuevo.';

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
  const [removedIds, setRemovedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [syncedAccounts, setSyncedAccounts] = useState(accounts);
  const [confirming, setConfirming] = useState<BankAccount | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<string | null>(null);
  const [deletePending, startDelete] = useTransition();
  const feedbackRef = useRef<HTMLParagraphElement>(null);

  if (accounts !== syncedAccounts) {
    setSyncedAccounts(accounts);
    setRemovedIds(new Set());
  }

  useEffect(() => {
    if (deleteError || deleteSuccess) feedbackRef.current?.focus();
  }, [deleteError, deleteSuccess]);

  const visibleAccounts = accounts.filter((account) => !removedIds.has(account.id));

  function confirmDelete() {
    if (!confirming || deletePending) return;
    const target = confirming;
    const formData = new FormData();
    formData.set('accountId', target.id);
    formData.set('sedeId', sedeId);
    setDeleteError(null);
    setDeleteSuccess(null);
    startDelete(async () => {
      try {
        const result = await deleteAccountAction(INITIAL_ACCOUNT_DELETE_STATE, formData);
        if (result.error) {
          setDeleteError(result.error);
          setConfirming(null);
          return;
        }
        if (!result.success) {
          setDeleteError(DELETE_ACCOUNT_FALLBACK);
          setConfirming(null);
          return;
        }
        setRemovedIds((current) => {
          const next = new Set(current);
          next.add(target.id);
          return next;
        });
        if (editing?.id === target.id) setEditing(null);
        setDeleteSuccess(result.success);
        setConfirming(null);
      } catch {
        setDeleteError(DELETE_ACCOUNT_FALLBACK);
        setConfirming(null);
      }
    });
  }

  return (
    <section
      className="flex min-w-0 flex-col gap-gutter-lg"
      aria-busy={deletePending || undefined}
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <SectionHeader
          title="Cuentas bancarias"
          count={visibleAccounts.length}
          description="Solo cuentas de esta sede; no existe cuenta global."
        />
        {canManage ? (
          <Button type="button" onClick={() => setEditing(null)}>Añadir cuenta</Button>
        ) : null}
      </div>

      {deleteError ? (
        <p
          ref={feedbackRef}
          role="alert"
          tabIndex={-1}
          className="text-body-sm text-danger focus:outline-none"
        >
          {deleteError}
        </p>
      ) : null}
      {deleteSuccess ? (
        <p
          ref={feedbackRef}
          role="status"
          tabIndex={-1}
          className="text-body-sm text-success focus:outline-none"
        >
          {deleteSuccess}
        </p>
      ) : null}

      {visibleAccounts.length === 0 ? (
        <Card className="p-gutter-md text-body-md text-ink-2">
          Todavía no hay cuentas registradas para esta sede.
        </Card>
      ) : (
        <ul className="flex min-w-0 flex-col gap-gutter-sm">
          {visibleAccounts.map((account) => (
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
                      <Button
                        type="button"
                        variant="danger"
                        aria-label={`Eliminar cuenta ${account.bankName}`}
                        disabled={deletePending}
                        onClick={() => setConfirming(account)}
                      >
                        <Trash2 size={16} strokeWidth={1.6} aria-hidden="true" />
                        Eliminar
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

      <ConfirmDialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        onConfirm={confirmDelete}
        title="Eliminar cuenta"
        description={
          confirming
            ? `Se eliminará la cuenta «${confirming.bankName}» (${confirming.accountNumber}). Si es la principal y no tiene donaciones, se marcará otra cuenta como principal. Las cuentas con donaciones no se eliminan: para conservar el historial, puedes Desactivar la cuenta.`
            : ''
        }
        warning={confirming ? 'Esta acción no se puede deshacer.' : undefined}
        confirmLabel="Eliminar cuenta"
        cancelLabel="Cancelar"
        pending={deletePending}
      />
    </section>
  );
}
