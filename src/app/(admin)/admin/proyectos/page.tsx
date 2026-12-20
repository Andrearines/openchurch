import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { getChurchBrand } from '@/features/setup/data/site-read-repository';
import { PrismaProjectRepository } from '@/features/projects/data/project-repository';
import { ProjectsPanel } from '@/features/projects/presentation/projects-panel';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeLabel, scopeSedeId } from '@/features/shell/domain/active-scope';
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
  const [projects, church] = await Promise.all([
    new PrismaProjectRepository().list(scope),
    getChurchBrand(),
  ]);

  return (
    <ProjectsPanel
      projects={projects}
      currency={church?.currency ?? 'USD'}
      scopeLabel={scopeLabel(resolution.scope)}
      canManage={canManage}
    />
  );
}
