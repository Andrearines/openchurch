import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import type { PublicEvent } from '../data/public-event-repository';
import { eventCoverUrl } from '../domain/event';
import Link from 'next/link';

const DATE_FORMAT: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
};

const TIME_FORMAT: Intl.DateTimeFormatOptions = {
  hour: '2-digit',
  minute: '2-digit',
};

export function formatEventDate(date: Date, timezone: string): string {
  return new Intl.DateTimeFormat('es', { ...DATE_FORMAT, timeZone: timezone }).format(date);
}

export function formatEventTime(date: Date, timezone: string): string {
  return new Intl.DateTimeFormat('es', { ...TIME_FORMAT, timeZone: timezone }).format(date);
}

export function EventCard({
  event,
  href,
  timezone,
}: {
  event: PublicEvent;
  href: string;
  timezone: string;
}) {
  const coverUrl = eventCoverUrl(event);

  return (
    <Card className="min-w-0 overflow-hidden">
      <Link
        href={href}
        className="flex h-full min-w-0 flex-col gap-gutter-sm rounded-md p-gutter-md transition-colors duration-state-change ease-state-change hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverUrl}
            alt={`Portada de ${event.title}`}
            className="h-40 w-full rounded border border-line object-cover"
          />
        ) : null}
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-sm">
          <h3 className="min-w-0 break-words font-display text-headline-md text-ink">
            {event.title}
          </h3>
          <Badge tone="secondary" className="shrink-0 tabular-nums">
            {formatEventDate(event.startsAt, timezone)}
          </Badge>
        </div>
        <p className="min-w-0 break-words text-body-sm text-ink-2 tabular-nums">
          {formatEventTime(event.startsAt, timezone)} · {event.location ?? 'Lugar por confirmar'}
        </p>
        <p className="min-w-0 break-words text-body-md text-ink-2">{event.description}</p>
      </Link>
    </Card>
  );
}
