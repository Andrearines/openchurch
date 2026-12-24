import type { PublicEvent } from '../data/public-event-repository';
import type { CalendarView as CalendarViewType } from './calendar-range';
import { CalendarView } from './calendar-view';

export function PublicEventsCalendar({
  events,
  view,
  anchorDate,
  timezone,
  baseHref,
}: {
  events: readonly PublicEvent[];
  view: CalendarViewType;
  anchorDate: Date;
  timezone: string;
  baseHref: string;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-gutter-md" aria-label="Calendario de eventos">
      <CalendarView
        events={events}
        view={view}
        anchorDate={anchorDate}
        timezone={timezone}
        baseHref={baseHref}
        eventLink="public"
        emptyMessage="No hay eventos programados en este periodo."
      />
    </section>
  );
}
