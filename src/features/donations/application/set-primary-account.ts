import type { SessionUser } from '@/features/auth/domain/session';
import type { BankAccountRepository } from '../data/bank-account-repository';
import { canManageAccounts, type AccountResult } from './create-account';

export async function setPrimaryAccount(
  user: SessionUser | null,
  accountId: string,
  sedeId: string,
  accounts: BankAccountRepository,
): Promise<AccountResult> {
  if (!canManageAccounts(user, sedeId)) {
    return { status: 'forbidden', error: 'No tienes permiso para gestionar cuentas de esta sede.' };
  }

  const account = await accounts.findById(accountId, sedeId);
  if (!account) return { status: 'notfound', error: 'No se encontró la cuenta.' };

  const done = await accounts.setPrimary(accountId, sedeId);
  if (!done) return { status: 'notfound', error: 'No se encontró la cuenta.' };
  return { status: 'ok', account: { ...account, isPrimary: true } };
}
