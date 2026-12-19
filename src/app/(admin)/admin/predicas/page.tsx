import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeLabel, scopeSedeId } from '@/features/shell/domain/active-scope';
import { PrismaSermonRepository } from '@/features/sermons/data/sermon-repository';
import { SermonsPanel } from '@/features/sermons/presentation/sermons-panel';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminPredicasPage() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!user) redirect('/login');

  const resolution = await resolveScopeFromRequest();
  const scope = scopeSedeId(resolution.scope);
  const canEdit = AuthorizationService.can(user, 'editSermons', scope);
  const sermons = canEdit ? await new PrismaSermonRepository().list(scope) : [];

  return (
    <div className="flex min-w-0 w-full flex-col gap-gutter-lg">
      <header className="flex min-w-0 flex-col gap-gutter-xs">
        <h1 className="min-w-0 break-words font-display text-headline-lg text-ink">Prédicas</h1>
        <p className="min-w-0 break-words text-body-md text-ink-2">
          Registra mensajes con audio para el ámbito elegido en el selector.
        </p>
      </header>
      <SermonsPanel
        sermons={sermons}
        scopeLabel={scopeLabel(resolution.scope)}
        canEdit={canEdit}
      />
    </div>
  );
}
