import { Card } from '@/components/ui/card';
import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeLabel, scopeSedeId } from '@/features/shell/domain/active-scope';
import { SermonForm } from '@/features/sermons/presentation/sermon-form';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminPredicaNuevaPage() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!user) redirect('/login');

  const resolution = await resolveScopeFromRequest();
  const scope = scopeSedeId(resolution.scope);
  if (!AuthorizationService.can(user, 'editSermons', scope)) {
    return (
      <Card className="p-gutter-lg text-body-md text-ink-2">
        No tienes permiso para escribir en este ámbito.
      </Card>
    );
  }

  return (
    <div className="flex min-w-0 w-full flex-col gap-gutter-lg">
      <header className="flex min-w-0 flex-col gap-gutter-xs">
        <h1 className="font-display text-headline-lg text-ink">Nueva prédica</h1>
        <p className="text-body-md text-ink-2">Ámbito: {scopeLabel(resolution.scope)}.</p>
      </header>
      <SermonForm />
    </div>
  );
}
