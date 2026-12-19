import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import { PrismaDonationRepository, type DonationRepository } from '../data/donation-repository';
import type { Donation, DonationStatus } from '../domain/donation';

export async function listDonations(
  user: SessionUser | null,
  scope: string | null,
  status: DonationStatus | undefined,
  repository: DonationRepository = new PrismaDonationRepository(),
): Promise<Donation[] | null> {
  const global = scope === null;
  const allowed = global
    ? AuthorizationService.can(user, 'confirmDonation', null)
    : AuthorizationService.can(user, 'viewSedeReports', scope);
  if (!allowed) return null;

  return repository.list(scope, status);
}
