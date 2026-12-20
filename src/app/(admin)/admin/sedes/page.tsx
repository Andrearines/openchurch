import { PageHeader } from '@/components/ui/page-header';
import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeSedeId } from '@/features/shell/domain/active-scope';
import { PrismaSedeRepository } from '@/features/sedes/data/sede-repository';
import { SedesManager } from '@/features/sedes/presentation/sedes-manager';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminSedesPage() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!user) redirect('/login');

  const resolution = await resolveScopeFromRequest();
  const sedes = await new PrismaSedeRepository().list(scopeSedeId(resolution.scope));
  const canManage = AuthorizationService.can(user, 'manageSedes', null);

  return (
    <div className="flex min-w-0 flex-col gap-gutter-lg">
      <PageHeader
        title="Sedes"
        description="Administra cada comunidad, su pastor y su identidad visual desde aquí."
      />
      <SedesManager sedes={sedes} canManage={canManage} />
    </div>
  );
}
