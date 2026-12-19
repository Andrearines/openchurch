import { Card } from '@/components/ui/card';
import type { PublicEvent } from '../data/public-event-repository';
import {
  calendarDays,
  formatMonth,
  nextMonth,
  previousMonth,
} from '../domain/event';
import { formatEventTime } from './event-card';
import Link from 'next/link';

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function monthParam(month: Date): string {
  return `${month.getUTCFullYear()}-${String(month.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function PublicEventsCalendar({
  events,
  month,
  timezone,
  baseHref,
}: {
  events: readonly PublicEvent[];
  month: Date;
  timezone: string;
  baseHref: string;
}) {
  const days = calendarDays(month);

  return (
    <section className="flex min-w-0 flex-col gap-gutter-md" aria-label="Calendario de eventos">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <Link
            href={`${baseHref}?month=${monthParam(previousMonth(month))}`}
            aria-label="Mes anterior"
            className="rounded border border-line px-3 py-1.5 text-label-md text-ink transition-colors duration-state-change ease-state-change hover:border-primary"
          >
            ‹
          </Link>
          <h2 className="font-display text-headline-md text-ink tabular-nums">
            {formatMonth(month)}
          </h2>
          <Link
            href={`${baseHref}?month=${monthParam(nextMonth(month))}`}
            aria-label="Mes siguiente"
            className="rounded border border-line px-3 py-1.5 text-label-md text-ink transition-colors duration-state-change ease-state-change hover:border-primary"
          >
            ›
          </Link>
        </div>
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
          const outside = day.getUTCMonth() !== month.getUTCMonth();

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
                {dayEvents.map((event) => (
                  <Link
                    key={event.id}
                    href={`${baseHref}/${event.slug}`}
                    className="block min-w-0 truncate rounded bg-primary-soft px-1.5 py-1 text-label-sm text-primary tabular-nums"
                  >
                    {formatEventTime(event.startsAt, timezone)} · {event.title}
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {events.length === 0 ? (
        <Card className="p-gutter-md text-body-md text-ink-2">
          No hay eventos programados en este mes.
        </Card>
      ) : null}
    </section>
  );
}
