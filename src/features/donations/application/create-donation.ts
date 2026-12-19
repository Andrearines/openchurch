import { getChurchBrand } from '@/features/setup/data/site-read-repository';
import { PrismaBankAccountRepository } from '../data/bank-account-repository';
import {
  PrismaDonationRepository,
  type DonationRepository,
} from '../data/donation-repository';
import type { BankAccountRepository } from '../data/bank-account-repository';
import { validateDonationInput, type Donation, type DonationInput } from '../domain/donation';

export type CreateDonationResult =
  | { status: 'ok'; donation: Donation }
  | { status: 'invalid' | 'forbidden'; error: string };

export interface CreateDonationDependencies {
  donations: DonationRepository;
  accounts: BankAccountRepository;
}

/** Preparado para US-021: hoy no existe ruta pública que lo invoque. */
export async function createDonation(
  input: DonationInput,
  dependencies: CreateDonationDependencies = {
    donations: new PrismaDonationRepository(),
    accounts: new PrismaBankAccountRepository(),
  },
): Promise<CreateDonationResult> {
  const parsed = validateDonationInput(input);
  if ('error' in parsed) return { status: 'invalid', error: parsed.error };

  if (parsed.fields.bankAccountId) {
    const account = await dependencies.accounts.findById(
      parsed.fields.bankAccountId,
      parsed.fields.sedeId,
    );
    if (!account) {
      return { status: 'invalid', error: 'La cuenta bancaria debe pertenecer a esta sede.' };
    }
  }

  const church = await getChurchBrand();
  const donation = await dependencies.donations.create({
    ...parsed.fields,
    currency: church?.currency ?? 'USD',
  });

  return { status: 'ok', donation };
}
