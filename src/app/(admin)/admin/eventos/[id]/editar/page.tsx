import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { cancelEventAction } from '@/features/events/actions/event-actions';
import { PrismaEventRepository } from '@/features/events/data/event-repository';
import { EventForm } from '@/features/events/presentation/event-form';
import { PrismaSedeRepository } from '@/features/sedes/data/sede-repository';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminEventoEditarPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!user) redirect('/login');

  const event = await new PrismaEventRepository().findById(id);
  if (!event) notFound();

  const allSedes = await new PrismaSedeRepository().list();
  const allowedSedeIds = user.isSuperadmin
    ? allSedes.map((sede) => sede.id)
    : allSedes.filter((sede) => sede.id === user.sedeId).map((sede) => sede.id);

  return (
    <div className="flex min-w-0 w-full flex-col gap-gutter-lg">
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex min-w-0 flex-col gap-gutter-xs">
          <h1 className="min-w-0 break-words font-display text-headline-lg text-ink">
            Editar evento
          </h1>
          <p className="text-body-md text-ink-2">
            {event.sedeIds.length === 0
              ? 'Evento global.'
              : `Compartido por ${event.sedeIds.length} sede(s).`}
          </p>
        </div>
        {event.status === 'scheduled' ? (
          <form
            action={async (formData: FormData) => {
              'use server';
              await cancelEventAction({ error: null, success: null }, formData);
            }}
          >
            <input type="hidden" name="eventId" value={event.id} />
            <Button type="submit" variant="secondary">Cancelar evento</Button>
          </form>
        ) : null}
      </header>
      <EventForm event={event} sedes={allSedes} allowedSedeIds={allowedSedeIds} />
    </div>
  );
}
