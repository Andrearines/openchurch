import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { getEventBySlugForSedeSlug } from '@/features/events/application/get-event-by-slug';
import { eventCoverUrl } from '@/features/events/domain/event';
import { formatEventDate, formatEventTime } from '@/features/events/presentation/event-card';
import Link from 'next/link';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function WebSedeEventoPage({
  params,
}: {
  params: Promise<{ sede: string; slug: string }>;
}) {
  const { sede: sedeSlug, slug } = await params;
  const result = await getEventBySlugForSedeSlug(sedeSlug, slug);
  if (!result) notFound();

  const { event, sede, timezone } = result;
  const coverUrl = eventCoverUrl(event);

  return (
    <article className="flex min-w-0 flex-col gap-gutter-lg">
      <header className="flex min-w-0 flex-col gap-gutter-sm">
        <h1 className="font-display text-display-lg text-ink">{event.title}</h1>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <Badge tone="secondary" className="tabular-nums">
            {formatEventDate(event.startsAt, timezone)} · {formatEventTime(event.startsAt, timezone)}
          </Badge>
          <span className="text-body-sm text-ink-2 tabular-nums">
            {event.location ?? 'Lugar por confirmar'}
          </span>
        </div>
      </header>
      {coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={coverUrl}
          alt={`Portada de ${event.title}`}
          className="h-64 w-full rounded-md border border-line object-cover"
        />
      ) : null}
      <Card className="p-gutter-lg text-body-lg text-ink-2">{event.description}</Card>
      <Link
        href={`/web/${sede.slug}/eventos`}
        className="w-fit text-label-lg text-primary transition-colors duration-state-change ease-state-change hover:underline"
      >
        Volver a eventos de {sede.name}
      </Link>
    </article>
  );
}
