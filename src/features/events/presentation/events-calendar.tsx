import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { calendarDays, formatEventTime, formatMonth, nextMonth, previousMonth, type Event } from '../domain/event';
import Link from 'next/link';

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function monthParam(month: Date): string {
  return `${month.getUTCFullYear()}-${String(month.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function EventsCalendar({
  events,
  month,
  canManage,
}: {
  events: readonly Event[];
  month: Date;
  canManage: boolean;
}) {
  const days = calendarDays(month);
  const currentMonth = month.getUTCMonth();

  return (
    <section className="flex min-w-0 flex-col gap-gutter-md" aria-label="Calendario de eventos">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <Link
            href={`/admin/eventos?month=${monthParam(previousMonth(month))}`}
            aria-label="Mes anterior"
            className="rounded border border-line px-3 py-1.5 text-label-md text-ink transition-colors duration-state-change ease-state-change hover:border-primary"
          >
            ‹
          </Link>
          <h2 className="font-display text-headline-md text-ink tabular-nums">
            {formatMonth(month)}
          </h2>
          <Link
            href={`/admin/eventos?month=${monthParam(nextMonth(month))}`}
            aria-label="Mes siguiente"
            className="rounded border border-line px-3 py-1.5 text-label-md text-ink transition-colors duration-state-change ease-state-change hover:border-primary"
          >
            ›
          </Link>
        </div>
        {canManage ? (
          <Link
            href="/admin/eventos/nuevo"
            className="rounded bg-primary px-gutter-md py-2.5 text-label-lg text-on-primary transition-colors duration-state-change ease-state-change hover:bg-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Nuevo evento
          </Link>
        ) : null}
      </div>

      <div className="grid min-w-0 grid-cols-7 gap-1" role="grid">
        {WEEKDAYS.map((day) => (
          <div key={day} className="p-gutter-xs text-center text-label-md text-ink-2">
            {day}
          </div>
        ))}
        {days.map((day) => {
          const dayEvents = events.filter((event) => {
            const start = event.startsAt;
            return (
              start.getUTCFullYear() === day.getUTCFullYear() &&
              start.getUTCMonth() === day.getUTCMonth() &&
              start.getUTCDate() === day.getUTCDate()
            );
          });
          const outside = day.getUTCMonth() !== currentMonth;

          return (
            <div
              key={day.toISOString()}
              role="gridcell"
              className={`min-w-0 rounded border border-line bg-surface p-gutter-xs ${
                outside ? 'opacity-60' : ''
              }`}
            >
              <p className="text-label-md tabular-nums text-ink-2">{day.getUTCDate()}</p>
              <div className="flex min-w-0 flex-col gap-1">
                {dayEvents.map((event) =>
                  canManage ? (
                    <Link
                      key={event.id}
                      href={`/admin/eventos/${event.id}/editar`}
                      className="block min-w-0 truncate rounded bg-primary-soft px-1.5 py-1 text-label-sm text-primary tabular-nums"
                    >
                      {formatEventTime(event.startsAt)} · {event.title}
                    </Link>
                  ) : (
                    <span
                      key={event.id}
                      className="block min-w-0 truncate rounded bg-surface-2 px-1.5 py-1 text-label-sm text-ink-2 tabular-nums"
                    >
                      {formatEventTime(event.startsAt)} · {event.title}
                    </span>
                  ),
                )}
              </div>
            </div>
          );
        })}
      </div>

      {events.some((event) => event.status === 'cancelled') ? (
        <Badge tone="neutral" className="w-fit bg-warning/15 text-warning">
          Cancelados incluidos
        </Badge>
      ) : null}
      {events.length === 0 ? (
        <Card className="p-gutter-md text-body-md text-ink-2">
          No hay eventos en este mes para el ámbito elegido.
        </Card>
      ) : null}
    </section>
  );
}
