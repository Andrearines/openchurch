import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeLabel, scopeSedeId } from '@/features/shell/domain/active-scope';
import { publishSermonAction } from '@/features/sermons/actions/sermon-actions';
import { PrismaSermonRepository } from '@/features/sermons/data/sermon-repository';
import { SermonForm } from '@/features/sermons/presentation/sermon-form';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminPredicaEditarPage({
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
  if (!AuthorizationService.can(user, 'editSermons', scope)) {
    return (
      <Card className="p-gutter-lg text-body-md text-ink-2">
        No tienes permiso para editar en este ámbito.
      </Card>
    );
  }

  const sermon = await new PrismaSermonRepository().findById(id, scope);
  if (!sermon) notFound();

  return (
    <div className="flex min-w-0 w-full flex-col gap-gutter-lg">
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex min-w-0 flex-col gap-gutter-xs">
          <h1 className="min-w-0 break-words font-display text-headline-lg text-ink">
            Editar prédica
          </h1>
          <p className="text-body-md text-ink-2">Ámbito: {scopeLabel(resolution.scope)}.</p>
        </div>
        {sermon.status === 'draft' ? (
          <form
            action={async (formData: FormData) => {
              'use server';
              await publishSermonAction({ error: null, success: null }, formData);
            }}
          >
            <input type="hidden" name="sermonId" value={sermon.id} />
            <Button type="submit">Publicar</Button>
          </form>
        ) : null}
      </header>
      <SermonForm sermon={sermon} />
    </div>
  );
}
