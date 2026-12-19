import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { PrismaProjectRepository } from '@/features/projects/data/project-repository';
import { ProjectsPanel } from '@/features/projects/presentation/projects-panel';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeLabel, scopeSedeId } from '@/features/shell/domain/active-scope';
import { PrismaSedeRepository } from '@/features/sedes/data/sede-repository';
import { getChurchBrand } from '@/features/setup/data/site-read-repository';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminProyectosPage() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!user) redirect('/login');

  const resolution = await resolveScopeFromRequest();
  const scope = scopeSedeId(resolution.scope);
  const canManage = AuthorizationService.can(user, 'manageProjects', scope);
  const [projects, church, sedes] = await Promise.all([
    new PrismaProjectRepository().list(scope),
    getChurchBrand(),
    new PrismaSedeRepository().list(),
  ]);
  const allowedSedeIds = user.isSuperadmin
    ? sedes.map((sede) => sede.id)
    : sedes.filter((sede) => sede.id === user.sedeId).map((sede) => sede.id);

  return (
    <div className="flex min-w-0 w-full flex-col gap-gutter-lg">
      <header className="flex min-w-0 flex-col gap-gutter-xs">
        <h1 className="min-w-0 break-words font-display text-headline-lg text-ink">
          Proyectos
        </h1>
        <p className="min-w-0 break-words text-body-md text-ink-2">
          Obra y campañas con avance calculado desde el checklist, nunca desde donaciones.
        </p>
      </header>
      <ProjectsPanel
        projects={projects}
        currency={church?.currency ?? 'USD'}
        scopeLabel={scopeLabel(resolution.scope)}
        canManage={canManage}
      />
      <p className="text-body-sm text-ink-2">
        Sedes con acceso: {allowedSedeIds.length > 0 ? allowedSedeIds.length : 'ninguna'}.
      </p>
    </div>
  );
}
