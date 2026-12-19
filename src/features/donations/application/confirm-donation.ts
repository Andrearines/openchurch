import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import { PrismaDonationRepository, type DonationRepository } from '../data/donation-repository';
import type { Donation } from '../domain/donation';

export type ConfirmDonationResult =
  | { status: 'ok'; donation: Donation; alreadyConfirmed: boolean }
  | { status: 'forbidden' | 'notfound'; error: string };

export async function confirmDonation(
  user: SessionUser | null,
  donationId: string,
  scope: string | null,
  repository: DonationRepository = new PrismaDonationRepository(),
  now: Date = new Date(),
): Promise<ConfirmDonationResult> {
  if (!AuthorizationService.can(user, 'confirmDonation', scope)) {
    return { status: 'forbidden', error: 'No tienes permiso para confirmar donaciones en este ámbito.' };
  }

  const result = await repository.confirm(donationId, scope, user!.id, now);
  if (!result.donation) return { status: 'notfound', error: 'No se encontró la donación.' };
  if (!result.updated) {
    return { status: 'ok', donation: result.donation, alreadyConfirmed: true };
  }
  return { status: 'ok', donation: result.donation, alreadyConfirmed: false };
}
