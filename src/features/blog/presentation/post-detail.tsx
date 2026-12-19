import { Card } from '@/components/ui/card';
import type { PublishedPost } from '../data/public-post-repository';
import { postCoverUrl, postParagraphs } from '../domain/post';
import { formatPostDate } from './post-card';
import Link from 'next/link';

export function PostDetail({ post, backHref }: { post: PublishedPost; backHref: string }) {
  const coverUrl = postCoverUrl(post);

  return (
    <article className="flex min-w-0 flex-col gap-gutter-lg">
      <header className="flex min-w-0 flex-col gap-gutter-sm">
        <h1 className="min-w-0 break-words font-display text-display-lg text-ink">
          {post.title}
        </h1>
        <p className="text-body-sm text-ink-2">
          Por {post.authorName} · {formatPostDate(post.publishedAt)}
        </p>
      </header>

      {coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={coverUrl}
          alt={`Portada de ${post.title}`}
          className="h-64 w-full rounded-md border border-line object-cover"
        />
      ) : null}

      <Card className="flex min-w-0 flex-col gap-gutter-md p-gutter-lg">
        {postParagraphs(post.body).map((paragraph, index) => (
          <p key={index} className="min-w-0 break-words text-body-lg text-ink">
            {paragraph}
          </p>
        ))}
      </Card>

      <Link
        href={backHref}
        className="w-fit text-label-lg text-primary transition-colors duration-state-change ease-state-change hover:underline"
      >
        Volver al blog
      </Link>
    </article>
  );
}
