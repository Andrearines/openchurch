import { PageHeader } from '@/components/ui/page-header';
import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { PrismaBankAccountRepository } from '@/features/donations/data/bank-account-repository';
import { AccountsPanel } from '@/features/donations/presentation/accounts-panel';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeSedeId } from '@/features/shell/domain/active-scope';
import { PrismaSedeRepository } from '@/features/sedes/data/sede-repository';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminCuentasPage({
  searchParams,
}: {
  searchParams: Promise<{ sedeId?: string }>;
}) {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!user) redirect('/login');

  const resolution = await resolveScopeFromRequest();
  const [query, sedes] = await Promise.all([
    searchParams,
    new PrismaSedeRepository().list(),
  ]);
  const activeScope = scopeSedeId(resolution.scope);
  const selectedSedeId = activeScope ?? query.sedeId ?? sedes[0]?.id ?? '';
  const canManage = Boolean(selectedSedeId) && AuthorizationService.can(user, 'manageBankAccounts', selectedSedeId);
  const accounts = selectedSedeId
    ? await new PrismaBankAccountRepository().list(selectedSedeId)
    : [];

  return (
    <div className="flex min-w-0 flex-col gap-gutter-lg">
      <PageHeader
        title="Cuentas bancarias"
        description="Cada sede publica sus propias cuentas. No hay cuenta global ni cobro online."
      />

      {activeScope === null && sedes.length > 0 ? (
        <nav aria-label="Sedes" className="flex flex-wrap gap-gutter-sm">
          {sedes.map((sede) => (
            <Link
              key={sede.id}
              href={`/admin/cuentas?sedeId=${sede.id}`}
              aria-current={sede.id === selectedSedeId ? 'page' : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border border-line px-3 py-1.5 text-label-sm transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                sede.id === selectedSedeId
                  ? 'bg-primary text-on-primary border-primary'
                  : 'bg-surface-2 text-ink-2 hover:text-primary'
              }`}
            >
              {sede.name}
            </Link>
          ))}
        </nav>
      ) : null}

      {!selectedSedeId ? (
        <div className="p-gutter-md text-body-md text-ink-2">
          Todavía no hay sedes. Crea una sede antes de registrar cuentas.
        </div>
      ) : (
        <AccountsPanel accounts={accounts} sedeId={selectedSedeId} canManage={canManage} />
      )}
    </div>
  );
}
