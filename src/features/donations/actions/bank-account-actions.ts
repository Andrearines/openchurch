'use server';

import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { isNextRedirectError } from '@/features/shell/domain/navigation-error';
import { revalidateCmsLayouts } from '@/lib/cache/revalidate-cms';
import { cookies } from 'next/headers';
import { createAccount } from '../application/create-account';
import { deactivateAccount } from '../application/deactivate-account';
import { deleteAccount } from '../application/delete-account';
import { setPrimaryAccount } from '../application/set-primary-account';
import { updateAccount } from '../application/update-account';
import { PrismaBankAccountRepository } from '../data/bank-account-repository';
import type { BankAccountInput } from '../domain/bank-account';

export interface AccountActionState {
  error: string | null;
  success: string | null;
}

export const INITIAL_ACCOUNT_DELETE_STATE: AccountActionState = { error: null, success: null };

const SAVE_ERROR = 'No se pudo guardar la cuenta. Inténtalo de nuevo.';
const DELETE_ACCOUNT_ERROR = 'No se pudo eliminar la cuenta. Inténtalo de nuevo.';

type AccountOutcome = { ok: true } | { ok: false; state: AccountActionState };

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

function inputFrom(formData: FormData): BankAccountInput {
  return {
    bankName: text(formData, 'bankName'),
    accountType: text(formData, 'accountType'),
    accountNumber: text(formData, 'accountNumber'),
    holder: text(formData, 'holder'),
    isPrimary: formData.get('isPrimary') === 'on',
    active: formData.get('active') === 'on',
    sedeId: text(formData, 'sedeId'),
  };
}

async function userFromCookie() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  return getCurrentUser(token);
}

function toState(result: { status: string; error?: string }): AccountActionState {
  return result.status === 'ok'
    ? { error: null, success: 'Cuenta guardada.' }
    : { error: result.error ?? 'No se pudo guardar.', success: null };
}

async function mutate(
  operation: () => Promise<{ status: string; error?: string }>,
): Promise<AccountOutcome> {
  try {
    const result = await operation();
    if (result.status !== 'ok') return { ok: false, state: toState(result) };
    return { ok: true };
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    return { ok: false, state: { error: SAVE_ERROR, success: null } };
  }
}

export async function createAccountAction(
  _previous: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const outcome = await mutate(async () => {
    const user = await userFromCookie();
    const input = inputFrom(formData);
    return createAccount(user, input, new PrismaBankAccountRepository());
  });
  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  return toState({ status: 'ok' });
}

export async function updateAccountAction(
  _previous: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const outcome = await mutate(async () => {
    const user = await userFromCookie();
    const input = inputFrom(formData);
    return updateAccount(
      user,
      text(formData, 'accountId'),
      input,
      new PrismaBankAccountRepository(),
    );
  });
  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  return toState({ status: 'ok' });
}

export async function setPrimaryAccountAction(
  _previous: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const outcome = await mutate(async () => {
    const user = await userFromCookie();
    const sedeId = text(formData, 'sedeId');
    return setPrimaryAccount(
      user,
      text(formData, 'accountId'),
      sedeId,
      new PrismaBankAccountRepository(),
    );
  });
  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  return toState({ status: 'ok' });
}

export async function toggleAccountActiveAction(
  _previous: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const outcome = await mutate(async () => {
    const user = await userFromCookie();
    const sedeId = text(formData, 'sedeId');
    return deactivateAccount(
      user,
      text(formData, 'accountId'),
      sedeId,
      text(formData, 'active') === 'on',
      new PrismaBankAccountRepository(),
    );
  });
  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  return toState({ status: 'ok' });
}

async function mutateDelete(
  operation: () => Promise<{ status: string; error?: string }>,
): Promise<AccountOutcome> {
  try {
    const result = await operation();
    if (result.status !== 'ok') {
      return {
        ok: false,
        state: { error: result.error ?? DELETE_ACCOUNT_ERROR, success: null },
      };
    }
    return { ok: true };
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    return { ok: false, state: { error: DELETE_ACCOUNT_ERROR, success: null } };
  }
}

export async function deleteAccountAction(
  _previous: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const outcome = await mutateDelete(async () => {
    const user = await userFromCookie();
    return deleteAccount(user, text(formData, 'accountId'), text(formData, 'sedeId'), {
      accounts: new PrismaBankAccountRepository(),
    });
  });
  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  return { error: null, success: 'Cuenta eliminada.' };
}
