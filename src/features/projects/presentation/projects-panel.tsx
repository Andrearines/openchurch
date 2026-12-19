import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import { calculateProgress } from '../domain/progress';
import { formatGoal, projectCoverUrl, type Project } from '../domain/project';
import Link from 'next/link';

export function ProjectsPanel({
  projects,
  currency,
  scopeLabel,
  canManage,
}: {
  projects: readonly Project[];
  currency: string;
  scopeLabel: string;
  canManage: boolean;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <SectionHeader
          title="Proyectos"
          count={projects.length}
          description={`Ámbito: ${scopeLabel}. El avance se calcula solo desde el checklist.`}
        />
        {canManage ? (
          <Link
            href="/admin/proyectos/nuevo"
            className="w-fit rounded bg-primary px-gutter-md py-2.5 text-label-lg text-on-primary transition-colors duration-state-change ease-state-change hover:bg-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Nuevo proyecto
          </Link>
        ) : null}
      </div>

      {projects.length === 0 ? (
        <Card className="p-gutter-md text-body-md text-ink-2">
          Todavía no hay proyectos en este ámbito.
        </Card>
      ) : (
        <ul className="grid min-w-0 gap-gutter-md md:grid-cols-2">
          {projects.map((project) => {
            const progress = calculateProgress(project.checklistItems);
            const coverUrl = projectCoverUrl(project);
            return (
              <li key={project.id} className="min-w-0">
                <Card className="flex h-full min-w-0 flex-col gap-gutter-sm p-gutter-lg">
                  <div className="flex min-w-0 flex-wrap items-start justify-between gap-gutter-sm">
                    <h3 className="min-w-0 break-words font-display text-headline-md text-ink">
                      {project.title}
                    </h3>
                    <Badge tone="secondary" className="shrink-0 tabular-nums">{progress}%</Badge>
                  </div>
                  {coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={coverUrl}
                      alt={`Portada de ${project.title}`}
                      className="h-32 w-full rounded border border-line object-cover"
                    />
                  ) : null}
                  <p className="min-w-0 break-words text-body-md text-ink-2">{project.description}</p>
                  <p className="text-body-sm text-ink-2 tabular-nums">
                    Meta: {formatGoal(project.goalAmount, currency)}
                  </p>
                  <div
                    role="progressbar"
                    aria-valuenow={progress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`Avance de ${project.title}`}
                    className="h-2 w-full overflow-hidden rounded-full bg-surface-2"
                  >
                    <div className="h-full rounded-full bg-secondary" style={{ width: `${progress}%` }} />
                  </div>
                  {canManage ? (
                    <Link
                      href={`/admin/proyectos/${project.id}/editar`}
                      className="w-fit text-label-lg text-primary transition-colors duration-state-change ease-state-change hover:underline"
                    >
                      Editar proyecto y checklist
                    </Link>
                  ) : null}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
