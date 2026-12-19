import { getUpcomingEvents } from '@/features/events/application/get-upcoming-events';
import { PublicEventsCalendar } from '@/features/events/presentation/public-events-calendar';
import { monthStart, nextMonth } from '@/features/events/domain/event';

export const dynamic = 'force-dynamic';

export default async function WebEventosPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { month: rawMonth } = await searchParams;
  const month =
    rawMonth && /^\d{4}-\d{2}$/.test(rawMonth)
      ? new Date(`${rawMonth}-01T00:00:00.000Z`)
      : monthStart(new Date());

  const view = await getUpcomingEvents(null, month, nextMonth(month));

  return (
    <div className="flex flex-col gap-section">
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-display text-headline-lg text-ink">Eventos</h1>
        <p className="text-body-md text-ink-2">
          Toda la agenda de la iglesia: eventos globales, de cada sede y compartidos.
        </p>
      </header>
      <PublicEventsCalendar
        events={view.events}
        month={month}
        timezone={view.timezone}
        baseHref="/web/eventos"
      />
    </div>
  );
}
