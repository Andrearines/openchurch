import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { DonationRepository } from '../data/donation-repository';
import type { Donation } from '../domain/donation';

export type DeleteDonationResult =
  | { status: 'ok'; donation: Donation }
  | { status: 'invalid' | 'forbidden' | 'notfound' | 'conflict'; error: string };

export interface DeleteDonationDependencies {
  donations: DonationRepository;
}

export const DELETE_DONATION_ERROR = 'No se pudo eliminar la ofrenda. Inténtalo de nuevo.';
export const CONFIRMED_DONATION_ERROR =
  'Solo se pueden eliminar ofrendas pendientes. Las confirmadas se conservan para los reportes.';

export async function deleteDonation(
  user: SessionUser | null,
  donationId: string,
  scope: string | null,
  dependencies: DeleteDonationDependencies,
): Promise<DeleteDonationResult> {
  if (!AuthorizationService.can(user, 'confirmDonation', scope)) {
    return {
      status: 'forbidden',
      error: 'No tienes permiso para eliminar donaciones en este ámbito.',
    };
  }

  let target: Donation | null;
  try {
    target = await dependencies.donations.findById(donationId, scope);
  } catch {
    return { status: 'invalid', error: DELETE_DONATION_ERROR };
  }
  if (!target) return { status: 'notfound', error: 'No se encontró la donación.' };
  if (!AuthorizationService.can(user, 'confirmDonation', target.sedeId)) {
    return {
      status: 'forbidden',
      error: 'No tienes permiso para gestionar donaciones de esta sede.',
    };
  }
  if (target.status !== 'pending') {
    return { status: 'conflict', error: CONFIRMED_DONATION_ERROR };
  }

  let deleted: boolean;
  try {
    deleted = await dependencies.donations.deletePending(target.id, target.sedeId);
  } catch {
    return { status: 'invalid', error: DELETE_DONATION_ERROR };
  }
  if (!deleted) {
    return { status: 'notfound', error: 'No se encontró la donación pendiente en esta sede.' };
  }
  return { status: 'ok', donation: target };
}
