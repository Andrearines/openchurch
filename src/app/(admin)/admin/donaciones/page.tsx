import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { getChurchBrand } from '@/features/setup/data/site-read-repository';
import { getDonationReports } from '@/features/donations/application/get-donation-reports';
import { listDonations } from '@/features/donations/application/list-donations';
import type { DonationStatus } from '@/features/donations/domain/donation';
import { DonationReport } from '@/features/donations/presentation/donation-report';
import { DonationsPanel } from '@/features/donations/presentation/donations-panel';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeSedeId } from '@/features/shell/domain/active-scope';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

function parseStatus(raw: string | undefined): DonationStatus | undefined {
  return raw === 'pending' || raw === 'confirmed' ? raw : undefined;
}

export default async function AdminDonacionesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!user) redirect('/login');

  const [{ status: rawStatus }, resolution, church] = await Promise.all([
    searchParams,
    resolveScopeFromRequest(),
    getChurchBrand(),
  ]);
  const scope = scopeSedeId(resolution.scope);
  const status = parseStatus(rawStatus);
  const [donations, reportView] = await Promise.all([
    listDonations(user, scope, status),
    getDonationReports(user, scope),
  ]);
  const canConfirm = AuthorizationService.can(user, 'confirmDonation', scope);
  const currency = church?.currency ?? 'USD';

  return (
    <div className="flex min-w-0 w-full flex-col gap-gutter-lg">
      {donations === null ? (
        <div className="p-gutter-lg text-body-md text-ink-2" role="alert">
          El agregado global de donaciones está disponible solo para el superadministrador.
        </div>
      ) : (
        <>
          <DonationsPanel donations={donations} currency={currency} canConfirm={canConfirm} />
          {reportView ? <DonationReport view={reportView} /> : null}
        </>
      )}
    </div>
  );
}
