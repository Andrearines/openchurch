import { getPublicProject } from '@/features/projects/application/get-public-project';
import { ProjectDetail } from '@/features/projects/presentation/project-detail';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function WebProyectoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getPublicProject(slug, null);
  if (!result) notFound();

  return (
    <ProjectDetail
      project={result.project}
      currency={result.currency}
      backHref="/web/proyectos"
      offeringHref="/web/ofrendar"
    />
  );
}
