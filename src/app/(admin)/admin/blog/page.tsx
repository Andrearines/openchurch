import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { PrismaPostRepository } from '@/features/blog/data/post-repository';
import { PostsPanel } from '@/features/blog/presentation/posts-panel';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeLabel, scopeSedeId } from '@/features/shell/domain/active-scope';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminBlogPage() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!user) redirect('/login');

  const resolution = await resolveScopeFromRequest();
  const scope = scopeSedeId(resolution.scope);
  const canEdit = AuthorizationService.can(user, 'editPosts', scope);
  const posts = canEdit ? await new PrismaPostRepository().list(scope) : [];

  return <PostsPanel posts={posts} scopeLabel={scopeLabel(resolution.scope)} canEdit={canEdit} />;
}
