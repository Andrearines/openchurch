import { SectionHeader } from '@/components/ui/section-header';
import { getPublicProjects } from '@/features/projects/application/get-public-projects';
import { getSiteImageGalleries } from '@/features/site/application/get-public-site';
import { firstSiteImage } from '@/features/site/domain/site-image';
import { ProjectCard } from '@/features/projects/presentation/project-card';
import { ProjectsEmptyState } from '@/features/projects/presentation/projects-empty-state';
import { SiteImageFrame } from '@/features/site/presentation/site-image-frame';

export const dynamic = 'force-dynamic';

export default async function WebProyectosPage() {
  const [result, galleries] = await Promise.all([getPublicProjects(null), getSiteImageGalleries()]);

  return (
    <div className="flex flex-col gap-section">
      <SiteImageFrame
        image={firstSiteImage(galleries.projects)}
        label="Imagen de proyectos"
        className="aspect-[16/9] w-full"
      />
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-display text-headline-lg text-ink">Proyectos</h1>
        <p className="text-body-md text-ink-2">
          Obras y campañas de toda la iglesia, con el avance real de cada checklist.
        </p>
      </header>
      <section className="flex flex-col gap-gutter-md">
        <SectionHeader title="Todos los proyectos" count={result.projects.length} />
        {result.projects.length === 0 ? (
          <ProjectsEmptyState />
        ) : (
          <ul className="grid gap-gutter-md md:grid-cols-2">
            {result.projects.map((project) => (
              <li key={project.id} className="min-w-0">
                <ProjectCard
                  project={project}
                  href={`/web/proyectos/${project.slug}`}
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
