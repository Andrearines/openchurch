import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { PrismaEventRepository } from '@/features/events/data/event-repository';
import { monthStart, nextMonth } from '@/features/events/domain/event';
import { EventsCalendar } from '@/features/events/presentation/events-calendar';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeSedeId } from '@/features/shell/domain/active-scope';
import { PrismaSedeRepository } from '@/features/sedes/data/sede-repository';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminEventosPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!user) redirect('/login');

  const { month: rawMonth } = await searchParams;
  const month =
    rawMonth && /^\d{4}-\d{2}$/.test(rawMonth)
      ? new Date(`${rawMonth}-01T00:00:00.000Z`)
      : monthStart(new Date());

  const resolution = await resolveScopeFromRequest();
  const scope = scopeSedeId(resolution.scope);
  const canManage = AuthorizationService.can(user, 'manageEvents', scope);
  const [events, allSedes] = await Promise.all([
    new PrismaEventRepository().list(scope, month, nextMonth(month)),
    new PrismaSedeRepository().list(),
  ]);
  const allowedSedeIds = user.isSuperadmin
    ? allSedes.map((sede) => sede.id)
    : allSedes.filter((sede) => sede.id === user.sedeId).map((sede) => sede.id);

  return (
    <div className="flex min-w-0 w-full flex-col gap-gutter-lg">
      <header className="flex min-w-0 flex-col gap-gutter-xs">
        <h1 className="min-w-0 break-words font-display text-headline-lg text-ink">Calendario</h1>
        <p className="min-w-0 break-words text-body-md text-ink-2">
          Eventos globales y de sede, compartidos entre varias comunidades en una sola fila.
        </p>
      </header>
      <EventsCalendar events={events} month={month} canManage={canManage} />
      {canManage && allowedSedeIds.length > 0 ? (
        <p className="text-body-sm text-ink-2">
          Puedes crear eventos para: {allSedes.filter((sede) => allowedSedeIds.includes(sede.id)).map((sede) => sede.name).join(', ')}.
        </p>
      ) : null}
    </div>
  );
}
