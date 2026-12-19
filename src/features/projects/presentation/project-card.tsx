import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { formatGoal, projectCoverUrl, type Project } from '../domain/project';
import { calculateProgress } from '../domain/progress';
import { ProgressBar } from './progress-bar';
import Link from 'next/link';

export function ProjectCard({
  project,
  href,
  currency,
}: {
  project: Project;
  href: string;
  currency: string;
}) {
  const coverUrl = projectCoverUrl(project);
  const progress = calculateProgress(project.checklistItems);

  return (
    <Card className="min-w-0 overflow-hidden">
      <Link
        href={href}
        className="flex h-full min-w-0 flex-col gap-gutter-sm rounded-md p-gutter-md transition-colors duration-state-change ease-state-change hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverUrl}
            alt={`Portada de ${project.title}`}
            className="h-40 w-full rounded border border-line object-cover"
          />
        ) : null}
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-sm">
          <h3 className="min-w-0 break-words font-display text-headline-md text-ink">
            {project.title}
          </h3>
          <Badge tone="secondary" className="shrink-0 tabular-nums">{progress}%</Badge>
        </div>
        <p className="min-w-0 break-words text-body-md text-ink-2">{project.description}</p>
        <p className="text-body-sm text-ink-2 tabular-nums">
          Meta: {formatGoal(project.goalAmount, currency)}
        </p>
        <ProgressBar value={progress} label="Avance del checklist" />
      </Link>
    </Card>
  );
}
