import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { formatGoal, projectCoverUrl, type Project } from '../domain/project';
import { calculateProgress } from '../domain/progress';
import { ProgressBar } from './progress-bar';
import Link from 'next/link';

export function ProjectDetail({
  project,
  currency,
  backHref,
  offeringHref,
}: {
  project: Project;
  currency: string;
  backHref: string;
  offeringHref: string;
}) {
  const coverUrl = projectCoverUrl(project);
  const progress = calculateProgress(project.checklistItems);

  return (
    <article className="flex min-w-0 flex-col gap-gutter-lg">
      <header className="flex min-w-0 flex-col gap-gutter-sm">
        <h1 className="min-w-0 break-words font-display text-display-lg text-ink">
          {project.title}
        </h1>
        <p className="text-body-sm text-ink-2 tabular-nums">
          Meta: {formatGoal(project.goalAmount, currency)}
        </p>
      </header>

      {coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={coverUrl}
          alt={`Portada de ${project.title}`}
          className="h-64 w-full rounded-md border border-line object-cover"
        />
      ) : null}

      <Card className="flex min-w-0 flex-col gap-gutter-md p-gutter-lg">
        <p className="min-w-0 break-words text-body-lg text-ink-2">{project.description}</p>
        <ProgressBar value={progress} label="Avance del checklist" />
        {project.checklistItems.length === 0 ? (
          <p className="text-body-md text-ink-2">
            Aún no hay ítems registrados en el checklist de este proyecto.
          </p>
        ) : (
          <ul className="flex min-w-0 flex-col gap-gutter-sm">
            {project.checklistItems.map((item) => (
              <li key={item.id} className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-sm border-b border-line pb-gutter-sm">
                <span className="min-w-0 break-words text-body-md text-ink">{item.label}</span>
                {item.done ? (
                  <Badge tone="neutral" className="bg-success text-on-success">Realizado</Badge>
                ) : (
                  <Badge tone="neutral">Pendiente</Badge>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="flex min-w-0 flex-wrap items-center gap-gutter-md">
        <Link
          href={offeringHref}
          className="w-fit rounded bg-primary px-gutter-md py-2.5 text-label-lg text-on-primary transition-colors duration-state-change ease-state-change hover:bg-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          Ofrendar
        </Link>
        <span className="text-body-sm text-ink-2">
          Las ofrendas se organizan por sede con cuenta bancaria, sin pago online.
        </span>
      </div>

      <Link
        href={backHref}
        className="w-fit text-label-lg text-primary transition-colors duration-state-change ease-state-change hover:underline"
      >
        Volver a proyectos
      </Link>
    </article>
  );
}
