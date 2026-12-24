import { getUpcomingEvents } from '@/features/events/application/get-upcoming-events';
import { getSiteImageGalleries } from '@/features/site/application/get-public-site';
import { PrismaPublicSiteRepository } from '@/features/site/data/public-site-repository';
import { type CarouselImage } from '@/components/ui/image-carousel';
import { ImageCarousel } from '@/components/ui/image-carousel';
import { PublicEventsCalendar } from '@/features/events/presentation/public-events-calendar';
import {
  calendarQueryRange,
  resolveCalendarState,
} from '@/features/events/presentation/calendar-range';

export const dynamic = 'force-dynamic';

export default async function WebEventosPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; date?: string; month?: string }>;
}) {
  const params = await searchParams;
  const church = await new PrismaPublicSiteRepository().findChurch();
  const timezone = church?.timezone ?? 'UTC';
  const { view: calendarView, anchor } = resolveCalendarState(params, timezone);
  const { from, to } = calendarQueryRange(calendarView, anchor);

  const [view, galleries] = await Promise.all([
    getUpcomingEvents(null, from, to),
    getSiteImageGalleries(),
  ]);

  const eventSlides: readonly CarouselImage[] = galleries.events.map((image) => ({
    id: image.id,
    url: image.url,
    alt: image.alt,
  }));

  return (
    <div className="flex flex-col gap-section">
      <ImageCarousel images={eventSlides} label="Imágenes de eventos" className="aspect-[16/9] w-full" />
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-display text-headline-lg text-ink">Eventos</h1>
        <p className="text-body-md text-ink-2">
          Toda la agenda de la iglesia: eventos globales, de cada sede y compartidos.
        </p>
      </header>
      <PublicEventsCalendar
        events={view.events}
        view={calendarView}
        anchorDate={anchor}
        timezone={timezone}
        baseHref="/web/eventos"
      />
    </div>
  );
}
