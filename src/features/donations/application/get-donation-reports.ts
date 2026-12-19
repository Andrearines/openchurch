import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import { getChurchBrand } from '@/features/setup/data/site-read-repository';
import {
  PrismaDonationRepository,
  type DonationRepository,
} from '../data/donation-repository';
import { aggregateDonations, type Donation, type DonationReport } from '../domain/donation';

export interface DonationReportView {
  report: DonationReport;
  currency: string;
  global: boolean;
}

export async function getDonationReports(
  user: SessionUser | null,
  scope: string | null,
  repository: DonationRepository = new PrismaDonationRepository(),
): Promise<DonationReportView | null> {
  if (scope === null && !AuthorizationService.can(user, 'confirmDonation', null)) return null;
  if (scope !== null && !AuthorizationService.can(user, 'viewSedeReports', scope)) return null;

  const [confirmed, church] = await Promise.all([
    repository.list(scope, 'confirmed'),
    getChurchBrand(),
  ]);

  return {
    report: aggregateDonations(confirmed),
    currency: church?.currency ?? 'USD',
    global: scope === null,
  };
}

export function reportDonations(donations: readonly Donation[]): DonationReport {
  return aggregateDonations(donations);
}
