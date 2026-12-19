import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { PostForm } from '@/features/blog/presentation/post-form';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeLabel, scopeSedeId } from '@/features/shell/domain/active-scope';
import { Card } from '@/components/ui/card';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminBlogNuevoPage() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!user) redirect('/login');

  const resolution = await resolveScopeFromRequest();
  const scope = scopeSedeId(resolution.scope);
  if (!AuthorizationService.can(user, 'editPosts', scope)) {
    return (
      <Card className="p-gutter-lg text-body-md text-ink-2">
        No tienes permiso para escribir en este ámbito.
      </Card>
    );
  }

  return (
    <div className="flex min-w-0 w-full flex-col gap-gutter-lg">
      <header className="flex min-w-0 flex-col gap-gutter-xs">
        <h1 className="font-display text-headline-lg text-ink">Nuevo artículo</h1>
        <p className="text-body-md text-ink-2">Ámbito: {scopeLabel(resolution.scope)}.</p>
      </header>
      <PostForm />
    </div>
  );
}
