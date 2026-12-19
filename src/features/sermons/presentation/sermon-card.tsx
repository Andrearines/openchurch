import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import type { PublishedSermon } from '../data/public-sermon-repository';
import { sermonCoverUrl } from '../domain/sermon';
import Link from 'next/link';

export function formatSermonDate(date: Date): string {
  return new Intl.DateTimeFormat('es', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function SermonCard({ sermon, href }: { sermon: PublishedSermon; href: string }) {
  const coverUrl = sermonCoverUrl(sermon);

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
            alt={`Portada de ${sermon.title}`}
            className="h-40 w-full rounded border border-line object-cover"
          />
        ) : null}
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-sm">
          <h3 className="min-w-0 break-words font-display text-headline-md text-ink">
            {sermon.title}
          </h3>
          <Badge tone="tertiary" className="shrink-0">{formatSermonDate(sermon.preachedAt)}</Badge>
        </div>
        <p className="min-w-0 break-words text-body-sm text-ink-2">
          {sermon.speaker} · {sermon.passage}
        </p>
        <p className="min-w-0 break-words text-body-md text-ink-2">{sermon.summary}</p>
      </Link>
    </Card>
  );
}
