import { SectionHeader } from '@/components/ui/section-header';
import { getPublicProjectsForSedeSlug } from '@/features/projects/application/get-public-projects';
import { ProjectCard } from '@/features/projects/presentation/project-card';
import { ProjectsEmptyState } from '@/features/projects/presentation/projects-empty-state';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function WebSedeProyectosPage({
  params,
}: {
  params: Promise<{ sede: string }>;
}) {
  const { sede: sedeSlug } = await params;
  const result = await getPublicProjectsForSedeSlug(sedeSlug);
  if (!result) notFound();

  return (
    <div className="flex flex-col gap-section">
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-display text-headline-lg text-ink">
          Proyectos de {result.sede.name}
        </h1>
        <p className="text-body-md text-ink-2">
          Avance real de las iniciativas de esta comunidad.
        </p>
      </header>
      <section className="flex flex-col gap-gutter-md">
        <SectionHeader title="Proyectos de la sede" count={result.projects.length} />
        {result.projects.length === 0 ? (
          <ProjectsEmptyState />
        ) : (
          <ul className="grid gap-gutter-md md:grid-cols-2">
            {result.projects.map((project) => (
              <li key={project.id} className="min-w-0">
                <ProjectCard
                  project={project}
                  href={`/web/${result.sede.slug}/proyectos/${project.slug}`}
                  currency={result.currency}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
