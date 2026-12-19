'use server';

import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { createAccount } from '../application/create-account';
import { deactivateAccount } from '../application/deactivate-account';
import { setPrimaryAccount } from '../application/set-primary-account';
import { updateAccount } from '../application/update-account';
import { PrismaBankAccountRepository } from '../data/bank-account-repository';
import type { BankAccountInput } from '../domain/bank-account';

export interface AccountActionState {
  error: string | null;
  success: string | null;
}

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

function revalidateAccountViews(): void {
  revalidatePath('/admin/cuentas');
  revalidatePath('/(public)/web/[sede]/ofrendar', 'page');
}

export async function createAccountAction(
  _previous: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const user = await userFromCookie();
  const input = inputFrom(formData);
  const result = await createAccount(user, input, new PrismaBankAccountRepository());
  if (result.status === 'ok') revalidateAccountViews();
  return toState(result);
}

export async function updateAccountAction(
  _previous: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const user = await userFromCookie();
  const input = inputFrom(formData);
  const result = await updateAccount(
    user,
    text(formData, 'accountId'),
    input,
    new PrismaBankAccountRepository(),
  );
  if (result.status === 'ok') revalidateAccountViews();
  return toState(result);
}

export async function setPrimaryAccountAction(
  _previous: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const user = await userFromCookie();
  const sedeId = text(formData, 'sedeId');
  const result = await setPrimaryAccount(
    user,
    text(formData, 'accountId'),
    sedeId,
    new PrismaBankAccountRepository(),
  );
  if (result.status === 'ok') revalidateAccountViews();
  return toState(result);
}

export async function toggleAccountActiveAction(
  _previous: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const user = await userFromCookie();
  const sedeId = text(formData, 'sedeId');
  const result = await deactivateAccount(
    user,
    text(formData, 'accountId'),
    sedeId,
    text(formData, 'active') === 'on',
    new PrismaBankAccountRepository(),
  );
  if (result.status === 'ok') revalidateAccountViews();
  return toState(result);
}
