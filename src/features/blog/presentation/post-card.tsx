import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { postCoverUrl } from '../domain/post';
import type { PublishedPost } from '../data/public-post-repository';
import Link from 'next/link';

export function formatPostDate(date: Date | null): string {
  if (!date) return '';
  return new Intl.DateTimeFormat('es', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function PostCard({ post, href }: { post: PublishedPost; href: string }) {
  const coverUrl = postCoverUrl(post);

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
            alt={`Portada de ${post.title}`}
            className="h-40 w-full rounded border border-line object-cover"
          />
        ) : null}
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-sm">
          <h3 className="min-w-0 break-words font-display text-headline-md text-ink">
            {post.title}
          </h3>
          <Badge tone="tertiary" className="shrink-0">{formatPostDate(post.publishedAt)}</Badge>
        </div>
        <p className="min-w-0 break-words text-body-md text-ink-2">{post.excerpt}</p>
      </Link>
    </Card>
  );
}
