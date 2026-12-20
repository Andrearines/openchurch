import { getUpcomingEventsForSedeSlug } from '@/features/events/application/get-upcoming-events';
import { getSiteImageGalleries } from '@/features/site/application/get-public-site';
import { type CarouselImage } from '@/components/ui/image-carousel';
import { ImageCarousel } from '@/components/ui/image-carousel';
import { PublicEventsCalendar } from '@/features/events/presentation/public-events-calendar';
import { monthStart, nextMonth } from '@/features/events/domain/event';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function WebSedeEventosPage({
  params,
  searchParams,
}: {
  params: Promise<{ sede: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  const { sede: sedeSlug } = await params;
  const { month: rawMonth } = await searchParams;
  const month =
    rawMonth && /^\d{4}-\d{2}$/.test(rawMonth)
      ? new Date(`${rawMonth}-01T00:00:00.000Z`)
      : monthStart(new Date());

  const [result, galleries] = await Promise.all([
    getUpcomingEventsForSedeSlug(sedeSlug, month, nextMonth(month)),
    getSiteImageGalleries(),
  ]);
  if (!result) notFound();

  const eventSlides: readonly CarouselImage[] = galleries.events.map((image) => ({
    id: image.id,
    url: image.url,
    alt: image.alt,
  }));

  return (
    <div className="flex flex-col gap-section">
      <ImageCarousel images={eventSlides} label="Imágenes de eventos" className="aspect-[16/9] w-full" />
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-display text-headline-lg text-ink">
          Eventos de {result.sede.name}
        </h1>
        <p className="text-body-md text-ink-2">
          Agenda de esta comunidad, incluidos los eventos compartidos.
        </p>
      </header>
      <PublicEventsCalendar
        events={result.events}
        month={month}
        timezone={result.timezone}
        baseHref={`/web/${result.sede.slug}/eventos`}
      />
    </div>
  );
}
