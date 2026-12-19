import { Card } from '@/components/ui/card';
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
import { scopeLabel, scopeSedeId } from '@/features/shell/domain/active-scope';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

const FILTERS = [
  { value: '', label: 'Todas' },
  { value: 'pending', label: 'Pendientes' },
  { value: 'confirmed', label: 'Confirmadas' },
] as const;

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
    <div className="flex min-w-0 w-full flex-col gap-gutter-xl">
      <header className="flex min-w-0 flex-col gap-gutter-xs">
        <h1 className="min-w-0 break-words font-display text-headline-lg text-ink">
          Donaciones
        </h1>
        <p className="min-w-0 break-words text-body-md text-ink-2">
          Ámbito: {scopeLabel(resolution.scope)} · Moneda: {currency}. Sin pasarelas ni cobro online.
        </p>
      </header>

      {donations === null ? (
        <Card className="p-gutter-lg text-body-md text-ink-2">
          El agregado global de donaciones está disponible solo para el superadministrador.
        </Card>
      ) : (
        <>
          <nav aria-label="Filtro de donaciones" className="flex flex-wrap gap-gutter-sm">
            {FILTERS.map((filter) => (
              <Link
                key={filter.value}
                href={filter.value ? `/admin/donaciones?status=${filter.value}` : '/admin/donaciones'}
                aria-current={status === parseStatus(filter.value) ? 'page' : undefined}
                className={`rounded-full px-3 py-1.5 text-label-sm transition-colors duration-state-change ease-state-change ${
                  status === parseStatus(filter.value)
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-2 text-ink-2 hover:text-primary'
                }`}
              >
                {filter.label}
              </Link>
            ))}
          </nav>

          <DonationsPanel donations={donations} currency={currency} canConfirm={canConfirm} />
        </>
      )}

      {reportView ? <DonationReport view={reportView} /> : null}
    </div>
  );
}
