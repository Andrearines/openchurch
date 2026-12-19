import type { SessionUser } from '@/features/auth/domain/session';
import type { BankAccountRepository } from '../data/bank-account-repository';
import { canManageAccounts, type AccountResult } from './create-account';

export async function deactivateAccount(
  user: SessionUser | null,
  accountId: string,
  sedeId: string,
  active: boolean,
  accounts: BankAccountRepository,
): Promise<AccountResult> {
  if (!canManageAccounts(user, sedeId)) {
    return { status: 'forbidden', error: 'No tienes permiso para gestionar cuentas de esta sede.' };
  }

  const account = await accounts.setActive(accountId, active, sedeId);
  if (!account) return { status: 'notfound', error: 'No se encontró la cuenta.' };
  return { status: 'ok', account };
}
