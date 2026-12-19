import type { SessionUser } from '@/features/auth/domain/session';
import type { BankAccountRepository } from '../data/bank-account-repository';
import { validateBankAccount, type BankAccountInput } from '../domain/bank-account';
import { canManageAccounts, type AccountResult } from './create-account';

export async function updateAccount(
  user: SessionUser | null,
  accountId: string,
  input: BankAccountInput,
  accounts: BankAccountRepository,
): Promise<AccountResult> {
  if (!canManageAccounts(user, input.sedeId)) {
    return { status: 'forbidden', error: 'No tienes permiso para gestionar cuentas de esta sede.' };
  }
  const current = await accounts.findById(accountId, input.sedeId);
  if (!current) return { status: 'notfound', error: 'No se encontró la cuenta.' };

  const parsed = validateBankAccount(input);
  if ('error' in parsed) return { status: 'invalid', error: parsed.error };

  const account = await accounts.update(accountId, parsed.fields, input.sedeId);
  if (!account) return { status: 'notfound', error: 'No se encontró la cuenta.' };
  return { status: 'ok', account };
}
