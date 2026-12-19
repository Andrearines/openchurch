import { Card } from '@/components/ui/card';
import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { ProjectForm } from '@/features/projects/presentation/project-form';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeSedeId } from '@/features/shell/domain/active-scope';
import { PrismaSedeRepository } from '@/features/sedes/data/sede-repository';
import { getChurchBrand } from '@/features/setup/data/site-read-repository';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminProyectoNuevoPage() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!user) redirect('/login');

  const resolution = await resolveScopeFromRequest();
  const scope = scopeSedeId(resolution.scope);
  if (!AuthorizationService.can(user, 'manageProjects', scope)) {
    return (
      <Card className="p-gutter-lg text-body-md text-ink-2">
        No tienes permiso para crear proyectos en este ámbito.
      </Card>
    );
  }

  const [church, sedes] = await Promise.all([
    getChurchBrand(),
    new PrismaSedeRepository().list(),
  ]);
  const allowedSedeIds = user.isSuperadmin
    ? sedes.map((sede) => sede.id)
    : sedes.filter((sede) => sede.id === user.sedeId).map((sede) => sede.id);

  return (
    <div className="flex min-w-0 w-full flex-col gap-gutter-lg">
      <header className="flex min-w-0 flex-col gap-gutter-xs">
        <h1 className="font-display text-headline-lg text-ink">Nuevo proyecto</h1>
        <p className="text-body-md text-ink-2">
          La meta se expresa en {church?.currency ?? 'USD'} y el avance saldrá del checklist.
        </p>
      </header>
      <ProjectForm
        sedes={sedes}
        allowedSedeIds={allowedSedeIds}
        currency={church?.currency ?? 'USD'}
      />
    </div>
  );
}
