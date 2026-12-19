import {
  PrismaBankAccountRepository,
  type BankAccountRepository,
} from '../data/bank-account-repository';
import type { BankAccount } from '../domain/bank-account';

export async function getActiveAccounts(
  sedeId: string,
  accounts: BankAccountRepository = new PrismaBankAccountRepository(),
): Promise<BankAccount[]> {
  return accounts.listActive(sedeId);
}
