import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { BankAccountRepository } from '../data/bank-account-repository';
import { validateBankAccount, type BankAccount, type BankAccountInput } from '../domain/bank-account';

export type AccountResult =
  | { status: 'ok'; account: BankAccount }
  | { status: 'invalid' | 'forbidden' | 'notfound'; error: string };

export function canManageAccounts(user: SessionUser | null, sedeId: string | null): boolean {
  return AuthorizationService.can(user, 'manageBankAccounts', sedeId);
}

export async function createAccount(
  user: SessionUser | null,
  input: BankAccountInput,
  accounts: BankAccountRepository,
): Promise<AccountResult> {
  if (!canManageAccounts(user, input.sedeId)) {
    return { status: 'forbidden', error: 'No tienes permiso para gestionar cuentas de esta sede.' };
  }

  const parsed = validateBankAccount(input);
  if ('error' in parsed) return { status: 'invalid', error: parsed.error };

  return { status: 'ok', account: await accounts.create(parsed.fields) };
}
