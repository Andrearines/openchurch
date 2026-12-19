import { getPublishedSermonForSedeSlug } from '@/features/sermons/application/get-published-sermon';
import { SermonDetail } from '@/features/sermons/presentation/sermon-detail';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function WebSedePredicaPage({
  params,
}: {
  params: Promise<{ sede: string; slug: string }>;
}) {
  const { sede: sedeSlug, slug } = await params;
  const result = await getPublishedSermonForSedeSlug(sedeSlug, slug);
  if (!result) notFound();

  return (
    <SermonDetail
      sermon={result.sermon}
      backHref={`/web/${result.sede.slug}/predicas`}
    />
  );
}
