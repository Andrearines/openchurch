export type CalendarView = 'mes' | 'semana' | 'tres-dias';

export interface CalendarViewOption {
  value: CalendarView;
  label: string;
}

export const CALENDAR_VIEWS: readonly CalendarViewOption[] = [
  { value: 'semana', label: 'Semana' },
  { value: 'mes', label: 'Mes' },
  { value: 'tres-dias', label: '3 días' },
];

export const WEEKDAYS_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

const WEEKDAYS_LONG = [
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
  'domingo',
] as const;

const MONTHS_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;

export interface CalendarQueryParams {
  view?: string;
  date?: string;
  month?: string;
}

export interface CalendarState {
  view: CalendarView;
  anchor: Date;
}

export interface CalendarEventLike {
  startsAt: Date;
}

export interface CalendarQueryRange {
  days: Date[];
  from: Date;
  to: Date;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_PATTERN = /^\d{4}-\d{2}$/;

export function resolveTimeZone(timezone: string | undefined | null): string {
  if (!timezone) return 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone }).format();
    return timezone;
  } catch {
    return 'UTC';
  }
}

export function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function addDays(date: Date, days: number): Date {
  const result = startOfUtcDay(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

export function formatDateParam(date: Date): string {
  const year = String(date.getUTCFullYear()).padStart(4, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateParam(value: string | undefined): Date | null {
  if (!value || !DATE_PATTERN.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function parseMonthParam(value: string | undefined): Date | null {
  if (!value || !MONTH_PATTERN.test(value)) return null;
  const [year, month] = value.split('-').map(Number);
  if (month < 1 || month > 12) return null;
  const date = new Date(Date.UTC(year, month - 1, 1));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1) return null;
  return date;
}

export function parseCalendarView(value: string | undefined): CalendarView {
  return value === 'semana' || value === 'mes' || value === 'tres-dias' ? value : 'mes';
}

export function eventDateKey(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: resolveTimeZone(timezone),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((item) => item.type === type)?.value ?? '';
  const year = part('year').padStart(4, '0');
  const month = part('month').padStart(2, '0');
  const day = part('day').padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayInTimeZone(timezone: string, now: Date = new Date()): Date {
  return parseDateParam(eventDateKey(now, timezone)) ?? startOfUtcDay(now);
}

export function resolveCalendarState(
  params: CalendarQueryParams,
  timezone: string,
  now: Date = new Date(),
): CalendarState {
  const view = parseCalendarView(params.view);
  const anchor =
    parseDateParam(params.date) ??
    parseMonthParam(params.month) ??
    todayInTimeZone(timezone, now);
  return { view, anchor };
}

function monthFirst(anchor: Date): Date {
  return new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1));
}

function weekdayIndex(day: Date): number {
  return (day.getUTCDay() + 6) % 7;
}

export function visibleDays(view: CalendarView, anchorDate: Date): Date[] {
  const anchor = startOfUtcDay(anchorDate);
  if (view === 'mes') {
    const first = monthFirst(anchor);
    const start = addDays(first, -weekdayIndex(first));
    return Array.from({ length: 42 }, (_, index) => addDays(start, index));
  }
  if (view === 'semana') {
    const start = addDays(anchor, -weekdayIndex(anchor));
    return Array.from({ length: 7 }, (_, index) => addDays(start, index));
  }
  return Array.from({ length: 3 }, (_, index) => addDays(anchor, index));
}

export function calendarQueryRange(view: CalendarView, anchorDate: Date): CalendarQueryRange {
  const days = visibleDays(view, anchorDate);
  const from = addDays(days[0], -1);
  const to = addDays(days[days.length - 1], 2);
  return { days, from, to };
}

export function previousPeriod(view: CalendarView, anchorDate: Date): Date {
  if (view === 'mes') {
    return new Date(Date.UTC(anchorDate.getUTCFullYear(), anchorDate.getUTCMonth() - 1, 1));
  }
  return addDays(anchorDate, view === 'semana' ? -7 : -3);
}

export function nextPeriod(view: CalendarView, anchorDate: Date): Date {
  if (view === 'mes') {
    return new Date(Date.UTC(anchorDate.getUTCFullYear(), anchorDate.getUTCMonth() + 1, 1));
  }
  return addDays(anchorDate, view === 'semana' ? 7 : 3);
}

export function calendarHref(baseHref: string, view: CalendarView, date: Date): string {
  const separator = baseHref.includes('?') ? '&' : '?';
  return `${baseHref}${separator}view=${view}&date=${formatDateParam(date)}`;
}

export function formatWeekdayShort(day: Date): string {
  return WEEKDAYS_SHORT[weekdayIndex(day)];
}

export function formatDayLabel(day: Date): string {
  return `${WEEKDAYS_LONG[weekdayIndex(day)]} ${day.getUTCDate()} de ${
    MONTHS_ES[day.getUTCMonth()]
  } de ${day.getUTCFullYear()}`;
}

export function formatDateRangeLabel(start: Date, end: Date): string {
  const sameYear = start.getUTCFullYear() === end.getUTCFullYear();
  const sameMonth = sameYear && start.getUTCMonth() === end.getUTCMonth();
  if (sameMonth) {
    return `${start.getUTCDate()} – ${end.getUTCDate()} de ${
      MONTHS_ES[start.getUTCMonth()]
    } de ${start.getUTCFullYear()}`;
  }
  if (sameYear) {
    return `${start.getUTCDate()} de ${MONTHS_ES[start.getUTCMonth()]} – ${end.getUTCDate()} de ${
      MONTHS_ES[end.getUTCMonth()]
    } de ${end.getUTCFullYear()}`;
  }
  return `${start.getUTCDate()} de ${MONTHS_ES[start.getUTCMonth()]} de ${start.getUTCFullYear()} – ${end.getUTCDate()} de ${MONTHS_ES[end.getUTCMonth()]} de ${end.getUTCFullYear()}`;
}

export function formatPeriodLabel(view: CalendarView, anchorDate: Date): string {
  if (view === 'mes') {
    return `${MONTHS_ES[anchorDate.getUTCMonth()]} de ${anchorDate.getUTCFullYear()}`;
  }
  const days = visibleDays(view, anchorDate);
  return formatDateRangeLabel(days[0], days[days.length - 1]);
}

export function groupEventsByDay<T extends CalendarEventLike>(
  events: readonly T[],
  days: readonly Date[],
  timezone: string,
): Map<string, T[]> {
  const visibleKeys = new Set(days.map((day) => formatDateParam(day)));
  const grouped = new Map<string, T[]>();
  for (const key of visibleKeys) grouped.set(key, []);
  for (const event of events) {
    const key = eventDateKey(event.startsAt, timezone);
    const bucket = grouped.get(key);
    if (bucket) bucket.push(event);
  }
  return grouped;
}
