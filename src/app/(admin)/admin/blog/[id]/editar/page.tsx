import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { publishPostAction } from '@/features/blog/actions/post-actions';
import { PrismaPostRepository } from '@/features/blog/data/post-repository';
import { PostForm } from '@/features/blog/presentation/post-form';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeLabel, scopeSedeId } from '@/features/shell/domain/active-scope';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminBlogEditarPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!user) redirect('/login');

  const resolution = await resolveScopeFromRequest();
  const scope = scopeSedeId(resolution.scope);
  if (!AuthorizationService.can(user, 'editPosts', scope)) {
    return (
      <Card className="p-gutter-lg text-body-md text-ink-2">
        No tienes permiso para editar en este ámbito.
      </Card>
    );
  }

  const post = await new PrismaPostRepository().findById(id, scope);
  if (!post) notFound();

  return (
    <div className="flex min-w-0 w-full flex-col gap-gutter-lg">
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex min-w-0 flex-col gap-gutter-xs">
          <h1 className="min-w-0 break-words font-display text-headline-lg text-ink">
            Editar artículo
          </h1>
          <p className="text-body-md text-ink-2">Ámbito: {scopeLabel(resolution.scope)}.</p>
        </div>
        {post.status === 'draft' ? (
          <form
            action={async (formData: FormData) => {
              'use server';
              await publishPostAction({ error: null, success: null }, formData);
            }}
          >
            <input type="hidden" name="postId" value={post.id} />
            <Button type="submit">Publicar</Button>
          </form>
        ) : null}
      </header>
      <PostForm post={post} />
    </div>
  );
}
