import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { BankAccountRepository } from '../data/bank-account-repository';
import type { BankAccount } from '../domain/bank-account';

export type DeleteAccountResult =
  | { status: 'ok'; account: BankAccount }
  | { status: 'invalid' | 'forbidden' | 'notfound' | 'conflict'; error: string };

export interface DeleteAccountDependencies {
  accounts: BankAccountRepository;
}

export const DELETE_ACCOUNT_ERROR = 'No se pudo eliminar la cuenta. Inténtalo de nuevo.';
export const ACCOUNT_HAS_DONATIONS_ERROR =
  'No se puede eliminar: la cuenta tiene donaciones asociadas. Para conservar el historial, Desactivar la cuenta en lugar de eliminarla.';

export async function deleteAccount(
  user: SessionUser | null,
  accountId: string,
  sedeId: string,
  dependencies: DeleteAccountDependencies,
): Promise<DeleteAccountResult> {
  if (!sedeId) {
    return { status: 'invalid', error: 'Selecciona una sede.' };
  }
  if (!AuthorizationService.can(user, 'manageBankAccounts', sedeId)) {
    return { status: 'forbidden', error: 'No tienes permiso para gestionar cuentas de esta sede.' };
  }

  let target: BankAccount | null;
  try {
    target = await dependencies.accounts.findById(accountId, sedeId);
  } catch {
    return { status: 'invalid', error: DELETE_ACCOUNT_ERROR };
  }
  if (!target) return { status: 'notfound', error: 'No se encontró la cuenta.' };
  if (!AuthorizationService.can(user, 'manageBankAccounts', target.sedeId)) {
    return { status: 'forbidden', error: 'No tienes permiso para gestionar cuentas de esta sede.' };
  }

  let outcome: Awaited<ReturnType<BankAccountRepository['deleteEligible']>>;
  try {
    outcome = await dependencies.accounts.deleteEligible(target.id, target.sedeId);
  } catch {
    return { status: 'invalid', error: DELETE_ACCOUNT_ERROR };
  }

  switch (outcome) {
    case 'deleted':
      return { status: 'ok', account: target };
    case 'hasDonations':
      return { status: 'conflict', error: ACCOUNT_HAS_DONATIONS_ERROR };
    case 'notfound':
      return { status: 'notfound', error: 'No se encontró la cuenta.' };
  }
}
