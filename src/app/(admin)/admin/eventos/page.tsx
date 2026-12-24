import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { PrismaEventRepository } from '@/features/events/data/event-repository';
import {
  calendarQueryRange,
  resolveCalendarState,
} from '@/features/events/presentation/calendar-range';
import { EventsCalendar } from '@/features/events/presentation/events-calendar';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeSedeId } from '@/features/shell/domain/active-scope';
import { PrismaSedeRepository } from '@/features/sedes/data/sede-repository';
import { PrismaPublicSiteRepository } from '@/features/site/data/public-site-repository';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminEventosPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; date?: string; month?: string }>;
}) {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!user) redirect('/login');

  const params = await searchParams;
  const [church, resolution] = await Promise.all([
    new PrismaPublicSiteRepository().findChurch(),
    resolveScopeFromRequest(),
  ]);
  const timezone = church?.timezone ?? 'UTC';
  const { view, anchor } = resolveCalendarState(params, timezone);
  const { from, to } = calendarQueryRange(view, anchor);

  const scope = scopeSedeId(resolution.scope);
  const canManage = AuthorizationService.can(user, 'manageEvents', scope);
  const [events, allSedes] = await Promise.all([
    new PrismaEventRepository().list(scope, from, to),
    new PrismaSedeRepository().list(),
  ]);
  const allowedSedeIds = user.isSuperadmin
    ? allSedes.map((sede) => sede.id)
    : allSedes.filter((sede) => sede.id === user.sedeId).map((sede) => sede.id);

  return (
    <div className="flex min-w-0 w-full flex-col gap-gutter-lg">
      <EventsCalendar
        events={events}
        view={view}
        anchorDate={anchor}
        timezone={timezone}
        canManage={canManage}
      />
      {canManage && allowedSedeIds.length > 0 ? (
        <p className="text-body-sm text-ink-2">
          Puedes crear eventos para: {allSedes.filter((sede) => allowedSedeIds.includes(sede.id)).map((sede) => sede.name).join(', ')}.
        </p>
      ) : null}
    </div>
  );
}
