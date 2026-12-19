import type { SessionUser } from '@/features/auth/domain/session';
import type { EventRepository } from '../data/event-repository';
import { canManageEventSedes, type EventResult } from './create-event';

export async function cancelEvent(
  user: SessionUser | null,
  eventId: string,
  events: EventRepository,
): Promise<EventResult> {
  const current = await events.findById(eventId);
  if (!current) return { status: 'notfound', error: 'No se encontró el evento.' };
  if (!canManageEventSedes(user, current.sedeIds)) {
    return { status: 'forbidden', error: 'No tienes permiso para gestionar todas las sedes implicadas.' };
  }

  const event = await events.cancel(eventId);
  if (!event) return { status: 'notfound', error: 'No se encontró el evento.' };
  return { status: 'ok', event };
}
