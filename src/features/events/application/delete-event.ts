import type { SessionUser } from '@/features/auth/domain/session';
import type { FileStorageRepository } from '@/features/storage/domain/file-storage-repository';
import type { EventRepository } from '../data/event-repository';
import type { Event } from '../domain/event';
import { canManageEventSedes } from './create-event';

export type DeleteEventResult =
  | { status: 'ok'; event: Event }
  | { status: 'invalid' | 'forbidden' | 'notfound'; error: string };

export interface DeleteEventDependencies {
  events: EventRepository;
  storage: FileStorageRepository;
}

const DELETE_ERROR = 'No se pudo eliminar el evento. Inténtalo de nuevo.';
const FORBIDDEN_ERROR = 'No tienes permiso para gestionar todas las sedes implicadas.';
const NOTFOUND_ERROR = 'No se encontró el evento.';

export async function deleteEvent(
  user: SessionUser | null,
  eventId: string,
  dependencies: DeleteEventDependencies,
): Promise<DeleteEventResult> {
  let current: Event | null;
  try {
    current = await dependencies.events.findById(eventId);
  } catch {
    return { status: 'invalid', error: DELETE_ERROR };
  }
  if (!current) return { status: 'notfound', error: NOTFOUND_ERROR };
  if (!canManageEventSedes(user, current.sedeIds)) {
    return { status: 'forbidden', error: FORBIDDEN_ERROR };
  }

  let deleted: Event | null;
  try {
    deleted = await dependencies.events.delete(eventId);
  } catch {
    return { status: 'invalid', error: DELETE_ERROR };
  }
  if (!deleted) return { status: 'notfound', error: NOTFOUND_ERROR };

  const keys = [...new Set([current.coverKey, deleted.coverKey].filter((key): key is string => Boolean(key)))];
  let failed = false;
  for (const key of keys) {
    try {
      await dependencies.storage.delete(key);
    } catch {
      failed = true;
    }
  }
  if (failed) return { status: 'invalid', error: DELETE_ERROR };

  return { status: 'ok', event: deleted };
}
