'use client';

import { useState } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/ui/page-header';
import { countForFilter, FilterBar } from '@/components/ui/filter-bar';
import { Badge } from '@/components/ui/badge';
import type { Event } from '../domain/event';
import type { CalendarView as CalendarViewType } from './calendar-range';
import { CalendarView } from './calendar-view';

const STATUS_FILTERS: readonly { value: string; label: string }[] = [
  { value: '', label: 'Todos' },
  { value: 'scheduled', label: 'Programados' },
  { value: 'cancelled', label: 'Cancelados' },
];

export function EventsCalendar({
  events,
  view,
  anchorDate,
  timezone,
  canManage,
}: {
  events: readonly Event[];
  view: CalendarViewType;
  anchorDate: Date;
  timezone: string;
  canManage: boolean;
}) {
  const [status, setStatus] = useState<string>('');

  const filtered = events.filter((event) => status === '' || event.status === status);

  return (
    <section className="flex min-w-0 flex-col gap-gutter-lg" aria-label="Calendario de eventos">
      <PageHeader
        title="Calendario"
        description="Eventos globales y de sede, compartidos entre varias comunidades en una sola fila."
        actions={
          canManage ? (
            <Link
              href="/admin/eventos/nuevo"
              className="inline-flex min-h-11 items-center rounded bg-primary px-gutter-md py-2.5 text-label-lg text-on-primary transition-colors duration-state-change ease-state-change hover:bg-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Nuevo evento
            </Link>
          ) : null
        }
      />
      <FilterBar
        items={STATUS_FILTERS.map((filter) => ({
          value: filter.value,
          label: filter.label,
          count: countForFilter(events, filter.value, (event, value) => event.status === value),
        }))}
        selectedValue={status}
        onChange={setStatus}
      />

      <CalendarView
        events={filtered}
        view={view}
        anchorDate={anchorDate}
        timezone={timezone}
        baseHref="/admin/eventos"
        eventLink={canManage ? 'admin' : 'none'}
        emptyMessage="No hay eventos en este periodo para el ámbito elegido."
      />

      {filtered.some((event) => event.status === 'cancelled') ? (
        <Badge tone="neutral" className="w-fit bg-warning/15 text-warning">
          Cancelados incluidos
        </Badge>
      ) : null}
    </section>
  );
}
