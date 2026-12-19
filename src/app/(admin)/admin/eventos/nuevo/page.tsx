import { Card } from '@/components/ui/card';
import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { EventForm } from '@/features/events/presentation/event-form';
import { PrismaSedeRepository } from '@/features/sedes/data/sede-repository';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminEventoNuevoPage() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!user) redirect('/login');

  const allSedes = await new PrismaSedeRepository().list();
  const allowedSedeIds = user.isSuperadmin
    ? allSedes.map((sede) => sede.id)
    : allSedes.filter((sede) => sede.id === user.sedeId).map((sede) => sede.id);

  const canManage = AuthorizationService.can(
    user,
    'manageEvents',
    user.isSuperadmin ? null : user.sedeId,
  );
  if (!canManage || allowedSedeIds.length === 0) {
    return (
      <Card className="p-gutter-lg text-body-md text-ink-2">
        No tienes permiso para crear eventos.
      </Card>
    );
  }

  const now = new Date();
  const defaultStart = now.toISOString().slice(0, 16);
  const defaultEnd = new Date(now.getTime() + 3600000).toISOString().slice(0, 16);

  return (
    <div className="flex min-w-0 w-full flex-col gap-gutter-lg">
      <header className="flex min-w-0 flex-col gap-gutter-xs">
        <h1 className="font-display text-headline-lg text-ink">Nuevo evento</h1>
        <p className="text-body-md text-ink-2">
          Marca todas las sedes que comparten el evento, o ninguna para el ámbito global.
        </p>
      </header>
      <EventForm
        sedes={allSedes}
        allowedSedeIds={allowedSedeIds}
        defaultStart={defaultStart}
        defaultEnd={defaultEnd}
      />
    </div>
  );
}
