import { getUpcomingEventsForSedeSlug } from '@/features/events/application/get-upcoming-events';
import { getSiteImageGalleries } from '@/features/site/application/get-public-site';
import { PrismaPublicSiteRepository } from '@/features/site/data/public-site-repository';
import { type CarouselImage } from '@/components/ui/image-carousel';
import { ImageCarousel } from '@/components/ui/image-carousel';
import { PublicEventsCalendar } from '@/features/events/presentation/public-events-calendar';
import {
  calendarQueryRange,
  resolveCalendarState,
} from '@/features/events/presentation/calendar-range';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function WebSedeEventosPage({
  params,
  searchParams,
}: {
  params: Promise<{ sede: string }>;
  searchParams: Promise<{ view?: string; date?: string; month?: string }>;
}) {
  const { sede: sedeSlug } = await params;
  const search = await searchParams;
  const church = await new PrismaPublicSiteRepository().findChurch();
  const timezone = church?.timezone ?? 'UTC';
  const { view, anchor } = resolveCalendarState(search, timezone);
  const { from, to } = calendarQueryRange(view, anchor);

  const [result, galleries] = await Promise.all([
    getUpcomingEventsForSedeSlug(sedeSlug, from, to),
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
        view={view}
        anchorDate={anchor}
        timezone={timezone}
        baseHref={`/web/${result.sede.slug}/eventos`}
      />
    </div>
  );
}
