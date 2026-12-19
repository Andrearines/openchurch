import { Card } from '@/components/ui/card';
import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { PrismaChecklistItemRepository } from '@/features/projects/data/checklist-item-repository';
import { PrismaProjectRepository } from '@/features/projects/data/project-repository';
import { ChecklistPanel } from '@/features/projects/presentation/checklist-panel';
import { ProjectForm } from '@/features/projects/presentation/project-form';
import { PrismaSedeRepository } from '@/features/sedes/data/sede-repository';
import { getChurchBrand } from '@/features/setup/data/site-read-repository';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminProyectoEditarPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!user) redirect('/login');

  const project = await new PrismaProjectRepository().findById(id);
  if (!project) notFound();

  if (!AuthorizationService.can(user, 'manageProjects', project.sedeId)) {
    return (
      <Card className="p-gutter-lg text-body-md text-ink-2">
        No tienes permiso para editar este proyecto.
      </Card>
    );
  }

  const [items, church, sedes] = await Promise.all([
    new PrismaChecklistItemRepository().list(project.id),
    getChurchBrand(),
    new PrismaSedeRepository().list(),
  ]);
  const canEditChecklist = AuthorizationService.can(user, 'markChecklistItem', project.sedeId);
  const allowedSedeIds = user.isSuperadmin
    ? sedes.map((sede) => sede.id)
    : sedes.filter((sede) => sede.id === user.sedeId).map((sede) => sede.id);

  return (
    <div className="flex min-w-0 w-full flex-col gap-gutter-xl">
      <header className="flex min-w-0 flex-col gap-gutter-xs">
        <h1 className="min-w-0 break-words font-display text-headline-lg text-ink">
          Editar proyecto
        </h1>
        <p className="text-body-md text-ink-2">
          Checklist con {items.length} tarea(s) y avance calculado desde los ítems marcados.
        </p>
      </header>
      <ProjectForm
        project={project}
        sedes={sedes}
        allowedSedeIds={allowedSedeIds}
        currency={church?.currency ?? 'USD'}
      />
      <ChecklistPanel project={project} items={items} canEdit={canEditChecklist} />
    </div>
  );
}
