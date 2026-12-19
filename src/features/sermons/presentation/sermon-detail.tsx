import { Card } from '@/components/ui/card';
import type { PublishedSermon } from '../data/public-sermon-repository';
import { sermonAudioUrl, sermonCoverUrl, sermonParagraphs } from '../domain/sermon';
import { formatSermonDate } from './sermon-card';
import Link from 'next/link';

export function SermonDetail({
  sermon,
  backHref,
}: {
  sermon: PublishedSermon;
  backHref: string;
}) {
  const coverUrl = sermonCoverUrl(sermon);

  return (
    <article className="flex min-w-0 flex-col gap-gutter-lg">
      <header className="flex min-w-0 flex-col gap-gutter-sm">
        <h1 className="min-w-0 break-words font-display text-display-lg text-ink">
          {sermon.title}
        </h1>
        <p className="text-body-sm text-ink-2">
          {sermon.speaker} · {sermon.passage} · {formatSermonDate(sermon.preachedAt)}
        </p>
      </header>

      <Card className="flex min-w-0 flex-col gap-gutter-md p-gutter-lg">
        <audio
          controls
          preload="none"
          src={sermonAudioUrl(sermon)}
          aria-label={`Audio de ${sermon.title}`}
          className="w-full"
        />
        {coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverUrl}
            alt={`Portada de ${sermon.title}`}
            className="h-64 w-full rounded border border-line object-cover"
          />
        ) : null}
      </Card>

      <Card className="flex min-w-0 flex-col gap-gutter-md p-gutter-lg">
        {sermonParagraphs(sermon.body).map((paragraph, index) => (
          <p key={index} className="min-w-0 break-words text-body-lg text-ink">
            {paragraph}
          </p>
        ))}
      </Card>

      <Link
        href={backHref}
        className="w-fit text-label-lg text-primary transition-colors duration-state-change ease-state-change hover:underline"
      >
        Volver a las prédicas
      </Link>
    </article>
  );
}
