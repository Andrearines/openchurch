import { getPublicProjectForSedeSlug } from '@/features/projects/application/get-public-project';
import { ProjectDetail } from '@/features/projects/presentation/project-detail';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function WebSedeProyectoPage({
  params,
}: {
  params: Promise<{ sede: string; slug: string }>;
}) {
  const { sede: sedeSlug, slug } = await params;
  const result = await getPublicProjectForSedeSlug(sedeSlug, slug);
  if (!result) notFound();

  return (
    <ProjectDetail
      project={result.project}
      currency={result.currency}
      backHref={`/web/${result.sede.slug}/proyectos`}
      offeringHref={`/web/${result.sede.slug}/ofrendar`}
    />
  );
}
