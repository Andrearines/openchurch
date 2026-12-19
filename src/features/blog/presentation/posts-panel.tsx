import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import { postCoverUrl, type Post } from '../domain/post';
import Link from 'next/link';

export function PostsPanel({
  posts,
  scopeLabel,
  canEdit,
}: {
  posts: readonly Post[];
  scopeLabel: string;
  canEdit: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-gutter-lg">
      <section className="flex min-w-0 flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <SectionHeader
            title="Artículos"
            count={posts.length}
            description={`Ámbito: ${scopeLabel}. Los borradores no son públicos.`}
          />
          {canEdit ? (
            <Link
              href="/admin/blog/nuevo"
              className="w-fit rounded bg-primary px-gutter-md py-2.5 text-label-lg text-on-primary transition-colors duration-state-change ease-state-change hover:bg-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Nuevo artículo
            </Link>
          ) : null}
        </div>

        {posts.length === 0 ? (
          <Card className="p-gutter-md text-body-md text-ink-2">
            Todavía no hay artículos en este ámbito.
          </Card>
        ) : (
          <ul className="flex min-w-0 flex-col gap-gutter-sm">
            {posts.map((post) => (
              <li key={post.id} className="min-w-0">
                <Card className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-md overflow-hidden p-gutter-md">
                  <div className="flex min-w-0 flex-1 items-center gap-gutter-md">
                    {postCoverUrl(post) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={postCoverUrl(post)!}
                        alt=""
                        className="h-10 w-10 shrink-0 rounded border border-line object-cover"
                      />
                    ) : null}
                    <div className="min-w-0">
                      <p className="min-w-0 break-words text-title-md text-ink">{post.title}</p>
                      <p className="min-w-0 break-all text-body-sm text-ink-2">/{post.slug}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-gutter-sm">
                    {post.status === 'published' ? (
                      <Badge tone="neutral" className="bg-success text-on-success">Publicado</Badge>
                    ) : (
                      <Badge tone="primary">Pendiente</Badge>
                    )}
                    {canEdit ? (
                      <Link
                        href={`/admin/blog/${post.id}/editar`}
                        className="rounded border border-line bg-surface px-3 py-2 text-label-md text-ink transition-colors duration-state-change ease-state-change hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        Editar
                      </Link>
                    ) : null}
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
