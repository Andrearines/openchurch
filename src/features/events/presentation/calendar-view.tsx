'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock,
  Sun,
  Trash2,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import {
  CALENDAR_VIEWS,
  WEEKDAYS_SHORT,
  calendarHref,
  formatDateParam,
  formatDayLabel,
  formatPeriodLabel,
  formatWeekdayShort,
  groupEventsByDay,
  nextPeriod,
  previousPeriod,
  resolveTimeZone,
  todayInTimeZone,
  visibleDays,
  type CalendarView,
} from './calendar-range';
import { formatEventTime } from './event-card';

export interface CalendarEventItem {
  id: string;
  slug: string;
  title: string;
  location: string | null;
  startsAt: Date;
  status: 'scheduled' | 'cancelled';
}

export type CalendarEventLink = 'none' | 'public' | 'admin';

export interface CalendarViewProps {
  events: readonly CalendarEventItem[];
  view: CalendarView;
  anchorDate: Date;
  timezone: string;
  baseHref: string;
  eventLink?: CalendarEventLink;
  hrefForEvent?: (event: CalendarEventItem) => string;
  emptyMessage?: string;
  onDeleteEvent?: (event: CalendarEventItem) => void;
  deletePending?: boolean;
}

const VIEW_ICONS = {
  semana: CalendarRange,
  mes: CalendarDays,
  'tres-dias': Calendar,
} as const;

const NAV_LABELS: Record<CalendarView, { previous: string; next: string }> = {
  mes: { previous: 'Mes anterior', next: 'Mes siguiente' },
  semana: { previous: 'Semana anterior', next: 'Semana siguiente' },
  'tres-dias': { previous: '3 días anteriores', next: '3 días siguientes' },
};

const CONTROL_CLASS =
  'inline-flex min-h-11 min-w-11 items-center justify-center rounded border border-line bg-surface text-label-md text-ink transition-colors duration-state-change ease-state-change hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none';

function gridColumnsClass(view: CalendarView): string {
  if (view === 'semana') return 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-7';
  if (view === 'tres-dias') return 'grid-cols-2 sm:grid-cols-3';
  return 'grid-cols-7';
}

function chunkDays(days: readonly Date[], size: number): Date[][] {
  const rows: Date[][] = [];
  for (let index = 0; index < days.length; index += size) {
    rows.push(days.slice(index, index + size));
  }
  return rows;
}

function eventCountLabel(count: number): string {
  return count === 1 ? '1 evento' : `${count} eventos`;
}

export function CalendarView({
  events,
  view,
  anchorDate,
  timezone,
  baseHref,
  eventLink = 'none',
  hrefForEvent,
  emptyMessage = 'No hay eventos para este periodo.',
  onDeleteEvent,
  deletePending = false,
}: CalendarViewProps) {
  const resolveHref = (event: CalendarEventItem): string | undefined => {
    if (hrefForEvent) return hrefForEvent(event);
    if (eventLink === 'public') return `${baseHref}/${event.slug}`;
    if (eventLink === 'admin') return `/admin/eventos/${event.id}/editar`;
    return undefined;
  };
  const timeZone = resolveTimeZone(timezone);
  const days = visibleDays(view, anchorDate);
  const todayKey = formatDateParam(todayInTimeZone(timeZone));
  const anchorKey = formatDateParam(anchorDate);
  const defaultSelectedKey = days.some((day) => formatDateParam(day) === todayKey)
    ? todayKey
    : anchorKey;
  const signature = `${view}|${anchorKey}|${todayKey}`;

  const [selection, setSelection] = useState({
    signature,
    key: defaultSelectedKey,
  });
  let activeSelection = selection;
  if (selection.signature !== signature) {
    activeSelection = { signature, key: defaultSelectedKey };
    setSelection(activeSelection);
  }

  const selectedDay =
    days.find((day) => formatDateParam(day) === activeSelection.key) ?? days[0];
  const selectedKey = formatDateParam(selectedDay);
  const grouped = groupEventsByDay(events, days, timeZone);
  const selectedEvents = grouped.get(selectedKey) ?? [];
  const rows = chunkDays(days, view === 'mes' ? 7 : days.length);
  const columnsClass = gridColumnsClass(view);
  const navLabels = NAV_LABELS[view];
  const today = todayInTimeZone(timeZone);
  const currentMonth = anchorDate.getUTCMonth();

  return (
    <div className="flex min-w-0 flex-col gap-gutter-md">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex min-w-0 flex-wrap items-center gap-gutter-sm">
          <Link
            href={calendarHref(baseHref, view, previousPeriod(view, anchorDate))}
            aria-label={navLabels.previous}
            className={CONTROL_CLASS}
          >
            <ChevronLeft aria-hidden="true" size={18} strokeWidth={1.8} />
          </Link>
          <h2 className="min-w-0 font-display text-headline-md text-ink tabular-nums">
            {formatPeriodLabel(view, anchorDate)}
          </h2>
          <Link
            href={calendarHref(baseHref, view, nextPeriod(view, anchorDate))}
            aria-label={navLabels.next}
            className={CONTROL_CLASS}
          >
            <ChevronRight aria-hidden="true" size={18} strokeWidth={1.8} />
          </Link>
          <Link
            href={calendarHref(baseHref, view, today)}
            className={`${CONTROL_CLASS} gap-1.5 px-3`}
          >
            <Sun aria-hidden="true" size={16} strokeWidth={1.8} />
            <span>Hoy</span>
          </Link>
        </div>
        <nav
          aria-label="Vistas del calendario"
          className="inline-flex min-w-0 flex-wrap items-center gap-0.5 rounded-md border border-line bg-surface p-0.5"
        >
          {CALENDAR_VIEWS.map((option) => {
            const active = option.value === view;
            const Icon = VIEW_ICONS[option.value];
            return (
              <Link
                key={option.value}
                href={calendarHref(baseHref, option.value, anchorDate)}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center gap-1 rounded px-2.5 text-label-md transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none ${
                  active
                    ? 'bg-primary-soft text-primary'
                    : 'text-ink-2 hover:text-ink'
                }`}
              >
                <Icon aria-hidden="true" size={15} strokeWidth={1.8} />
                <span>{option.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div
        role="grid"
        aria-label={`Calendario en vista ${CALENDAR_VIEWS.find((option) => option.value === view)?.label ?? 'Mes'}`}
        className={`grid min-w-0 gap-1.5 sm:gap-2 ${columnsClass}`}
      >
        {view === 'mes' ? (
          <div role="row" className={`col-span-full grid min-w-0 gap-1.5 sm:gap-2 ${columnsClass}`}>
            {WEEKDAYS_SHORT.map((weekday) => (
              <div
                key={weekday}
                role="columnheader"
                className="min-w-0 p-gutter-xs text-center text-label-md text-ink-2"
              >
                {weekday}
              </div>
            ))}
          </div>
        ) : null}

        {rows.map((row) => (
          <div
            key={formatDateParam(row[0])}
            role="row"
            className={`col-span-full grid min-w-0 gap-1.5 sm:gap-2 ${columnsClass}`}
          >
            {row.map((day) => {
              const key = formatDateParam(day);
              const dayEvents = grouped.get(key) ?? [];
              const isToday = key === todayKey;
              const isSelected = key === selectedKey;
              const outside = view === 'mes' && day.getUTCMonth() !== currentMonth;

              return (
                <div
                  key={key}
                  role="gridcell"
                  className={`group relative aspect-square min-w-0 overflow-hidden rounded border transition-colors duration-state-change ease-state-change motion-reduce:transition-none ${
                    isSelected
                      ? 'border-primary bg-primary-soft'
                      : 'border-line bg-surface hover:border-primary'
                  } ${outside ? 'opacity-60' : ''}`}
                >
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    aria-current={isToday ? 'date' : undefined}
                    aria-label={`${formatDayLabel(day)}${isToday ? ' (hoy)' : ''}: ${eventCountLabel(dayEvents.length)}`}
                    onClick={() => setSelection({ signature, key })}
                    className="absolute inset-0 z-0 h-full w-full min-w-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                  />
                  <div className="pointer-events-none relative z-10 flex h-full min-w-0 flex-col gap-0.5 p-gutter-xs sm:p-gutter-sm">
                    <div
                      aria-hidden="true"
                      className="flex min-w-0 items-start justify-between gap-0.5"
                    >
                      <span className="flex min-w-0 items-baseline gap-1">
                        <span className="font-display text-title-md text-ink tabular-nums">
                          {day.getUTCDate()}
                        </span>
                        {view !== 'mes' ? (
                          <span className="truncate text-label-sm text-ink-2">
                            {formatWeekdayShort(day)}
                          </span>
                        ) : null}
                      </span>
                      {isToday ? (
                        <span className="inline-flex shrink-0 items-center gap-0.5 text-primary">
                          <Sun aria-hidden="true" size={11} strokeWidth={2} />
                          <span
                            className={
                              view === 'mes'
                                ? 'hidden text-[10px] leading-none sm:inline'
                                : 'text-label-sm leading-none'
                            }
                          >
                            Hoy
                          </span>
                        </span>
                      ) : null}
                    </div>

                    {view === 'mes' ? (
                      <>
                        <ul
                          aria-label={`Eventos del ${formatDayLabel(day)}`}
                          className="hidden min-w-0 flex-col gap-0.5 sm:flex"
                        >
                          {dayEvents.slice(0, 2).map((event) => (
                            <li key={event.id} className="min-w-0">
                              <DayEventChip
                                event={event}
                                href={resolveHref(event)}
                                timeZone={timeZone}
                                selected={isSelected}
                              />
                            </li>
                          ))}
                          {dayEvents.length > 2 ? (
                            <li
                              aria-hidden="true"
                              className="min-w-0 truncate text-label-sm text-ink-2 tabular-nums"
                            >
                              +{dayEvents.length - 2}
                            </li>
                          ) : null}
                        </ul>
                        <div
                          aria-hidden="true"
                          className="flex min-w-0 flex-wrap items-center gap-0.5 sm:hidden"
                        >
                          {dayEvents.slice(0, 3).map((event) => (
                            <span
                              key={event.id}
                              className="h-1.5 w-1.5 rounded-full bg-primary"
                            />
                          ))}
                          {dayEvents.length > 0 ? (
                            <span className="text-[10px] leading-none text-ink-2 tabular-nums">
                              {dayEvents.length}
                            </span>
                          ) : null}
                        </div>
                      </>
                    ) : (
                      <ul
                        aria-label={`Eventos del ${formatDayLabel(day)}`}
                        className="flex min-w-0 flex-col gap-0.5 overflow-hidden"
                      >
                        {dayEvents.length === 0 ? (
                          <li aria-hidden="true" className="truncate text-label-sm text-ink-2">
                            Sin eventos
                          </li>
                        ) : null}
                        {dayEvents.slice(0, 3).map((event) => (
                          <li key={event.id} className="min-w-0">
                            <DayEventChip
                              event={event}
                              href={resolveHref(event)}
                              timeZone={timeZone}
                              selected={isSelected}
                            />
                          </li>
                        ))}
                        {dayEvents.length > 3 ? (
                          <li
                            aria-hidden="true"
                            className="min-w-0 truncate text-label-sm text-ink-2 tabular-nums"
                          >
                            +{dayEvents.length - 3}
                          </li>
                        ) : null}
                      </ul>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {events.length === 0 ? (
        <Card className="p-gutter-md text-body-md text-ink-2">{emptyMessage}</Card>
      ) : null}

      <section
        aria-label={`Agenda del día ${formatDayLabel(selectedDay)}`}
        className="flex min-w-0 flex-col gap-gutter-sm rounded-md border border-line bg-surface p-gutter-md"
      >
        <header className="flex min-w-0 flex-wrap items-baseline justify-between gap-gutter-xs">
          <h3 className="min-w-0 break-words font-display text-title-lg text-ink">
            {formatDayLabel(selectedDay)}
          </h3>
          <span className="shrink-0 text-label-md text-ink-2 tabular-nums">
            {eventCountLabel(selectedEvents.length)}
          </span>
        </header>
        {selectedEvents.length === 0 ? (
          <p className="text-body-md text-ink-2">No hay eventos para este día.</p>
        ) : (
          <ul className="flex min-w-0 flex-col gap-gutter-sm">
            {selectedEvents.map((event) => {
              const href = resolveHref(event);
              return (
                <li
                  key={event.id}
                  className="flex min-w-0 flex-col gap-1 rounded border border-line bg-surface-2 p-gutter-sm"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-x-gutter-sm gap-y-0.5 text-label-md text-ink-2">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock aria-hidden="true" size={14} strokeWidth={1.8} />
                      <time dateTime={event.startsAt.toISOString()}>
                        {formatEventTime(event.startsAt, timeZone)}
                      </time>
                    </span>
                    <span className="min-w-0 break-words">
                      {event.location ?? 'Lugar por confirmar'}
                    </span>
                  </div>
                  <div className="flex min-w-0 items-start justify-between gap-gutter-sm">
                    {href ? (
                      <Link
                        href={href}
                        className="min-w-0 break-words rounded text-title-md text-primary underline-offset-2 transition-colors duration-state-change ease-state-change hover:text-primary-hover hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none"
                      >
                        {event.title}
                      </Link>
                    ) : (
                      <p className="min-w-0 break-words text-title-md text-ink">{event.title}</p>
                    )}
                    {onDeleteEvent ? (
                      <button
                        type="button"
                        onClick={() => onDeleteEvent(event)}
                        disabled={deletePending}
                        aria-label={`Eliminar ${event.title}`}
                        title="Eliminar evento"
                        className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded border border-line bg-surface text-danger transition-colors duration-state-change ease-state-change hover:border-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 motion-reduce:transition-none"
                      >
                        <Trash2 aria-hidden="true" size={16} strokeWidth={1.8} />
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function DayEventChip({
  event,
  href,
  timeZone,
  selected,
}: {
  event: CalendarEventItem;
  href?: string;
  timeZone: string;
  selected: boolean;
}) {
  const label = `${formatEventTime(event.startsAt, timeZone)} · ${event.title}`;
  const tone = href
    ? selected
      ? 'bg-surface text-primary'
      : 'bg-primary-soft text-primary'
    : selected
      ? 'bg-surface text-ink-2'
      : 'bg-surface-2 text-ink-2';
  const className = `pointer-events-auto block min-w-0 truncate rounded px-1 py-0.5 text-label-sm tabular-nums transition-colors duration-state-change ease-state-change motion-reduce:transition-none ${tone}`;

  if (href) {
    return (
      <Link
        href={href}
        title={label}
        className={`${className} hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
      >
        {label}
      </Link>
    );
  }
  return <span className={className}>{label}</span>;
}
