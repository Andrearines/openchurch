import { getPublishedSermon } from '@/features/sermons/application/get-published-sermon';
import { SermonDetail } from '@/features/sermons/presentation/sermon-detail';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function WebPredicaPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const sermon = await getPublishedSermon(slug, null);
  if (!sermon) notFound();

  return <SermonDetail sermon={sermon} backHref="/web/predicas" />;
}
