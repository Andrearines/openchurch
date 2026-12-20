import { SectionHeader } from '@/components/ui/section-header';
import { getPublishedSermonsForSedeSlug } from '@/features/sermons/application/get-published-sermons';
import { getSiteImageGalleries } from '@/features/site/application/get-public-site';
import { type CarouselImage } from '@/components/ui/image-carousel';
import { ImageCarousel } from '@/components/ui/image-carousel';
import { SermonCard } from '@/features/sermons/presentation/sermon-card';
import { SermonsEmptyState } from '@/features/sermons/presentation/sermons-empty-state';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function WebSedePredicasPage({
  params,
}: {
  params: Promise<{ sede: string }>;
}) {
  const { sede: sedeSlug } = await params;
  const [result, galleries] = await Promise.all([
    getPublishedSermonsForSedeSlug(sedeSlug),
    getSiteImageGalleries(),
  ]);
  if (!result) notFound();

  const sermonSlides: readonly CarouselImage[] = galleries.sermons.map((image) => ({
    id: image.id,
    url: image.url,
    alt: image.alt,
  }));

  return (
    <div className="flex flex-col gap-section">
      <ImageCarousel images={sermonSlides} label="Imágenes de prédicas" className="aspect-[16/9] w-full" />
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-display text-headline-lg text-ink">
          Prédicas de {result.sede.name}
        </h1>
        <p className="text-body-md text-ink-2">
          Mensajes compartidos por esta comunidad.
        </p>
      </header>
      <section className="flex flex-col gap-gutter-md">
        <SectionHeader title="Prédicas publicadas" count={result.sermons.length} />
        {result.sermons.length === 0 ? (
          <SermonsEmptyState />
        ) : (
          <ul className="grid gap-gutter-md md:grid-cols-2">
            {result.sermons.map((sermon) => (
              <li key={sermon.id} className="min-w-0">
                <SermonCard
                  sermon={sermon}
                  href={`/web/${result.sede.slug}/predicas/${sermon.slug}`}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
