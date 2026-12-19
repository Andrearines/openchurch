import { slugify } from '@/features/setup/domain/install-input';

export type EventStatus = 'scheduled' | 'cancelled';

export interface Event {
  id: string;
  slug: string;
  title: string;
  description: string;
  location: string | null;
  startsAt: Date;
  endsAt: Date;
  coverKey: string | null;
  coverMime: string | null;
  coverSize: number | null;
  authorId: string;
  status: EventStatus;
  sedeIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface EventInput {
  title: string;
  slug: string;
  description: string;
  location: string;
  startsAt: string;
  endsAt: string;
  sedeIds: string[];
}

export interface EventFields {
  title: string;
  slug: string;
  description: string;
  location: string | null;
  startsAt: Date;
  endsAt: Date;
  sedeIds: string[];
}

export function eventCoverUrl(event: Pick<Event, 'coverKey'>): string | null {
  return event.coverKey ? `/api/assets/${event.coverKey}` : null;
}

export function validateEventInput(
  input: EventInput,
): { fields: EventFields } | { error: string } {
  const fields: EventFields = {
    title: input.title.trim(),
    slug: slugify(input.slug || input.title).toLowerCase(),
    description: input.description.trim(),
    location: input.location.trim() || null,
    startsAt: new Date(input.startsAt),
    endsAt: new Date(input.endsAt),
    sedeIds: [...new Set(input.sedeIds)],
  };

  if (!fields.title) return { error: 'Escribe el título del evento.' };
  if (!fields.slug) return { error: 'El identificador no es válido.' };
  if (Number.isNaN(fields.startsAt.getTime()) || Number.isNaN(fields.endsAt.getTime())) {
    return { error: 'Elige fechas válidas.' };
  }
  if (fields.endsAt <= fields.startsAt) {
    return { error: 'El fin debe ser posterior al inicio.' };
  }

  return { fields };
}

export function monthStart(month: Date): Date {
  return new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), 1));
}

export function nextMonth(month: Date): Date {
  return new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1));
}

export function previousMonth(month: Date): Date {
  return new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() - 1, 1));
}

export function calendarDays(month: Date): Date[] {
  const first = monthStart(month);
  const weekday = (first.getUTCDay() + 6) % 7;
  const start = new Date(first);
  start.setUTCDate(start.getUTCDate() - weekday);
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start);
    day.setUTCDate(start.getUTCDate() + index);
    return day;
  });
}

export function formatMonth(month: Date): string {
  return new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    month,
  );
}

export function formatEventTime(date: Date): string {
  return new Intl.DateTimeFormat('es', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(date);
}
