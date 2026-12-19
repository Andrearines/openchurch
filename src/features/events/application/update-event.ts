import type { SessionUser } from '@/features/auth/domain/session';
import type { LogoFile } from '@/features/setup/domain/logo';
import type { EventWriteData } from '../data/event-repository';
import { validateEventInput, type EventInput } from '../domain/event';
import {
  canManageEventSedes,
  uploadEventCover,
  type EventDependencies,
  type EventResult,
} from './create-event';

export async function updateEvent(
  user: SessionUser | null,
  eventId: string,
  input: EventInput,
  cover: LogoFile | null,
  dependencies: EventDependencies,
): Promise<EventResult> {
  const current = await dependencies.events.findById(eventId);
  if (!current) return { status: 'notfound', error: 'No se encontró el evento.' };

  const involved = [...new Set([...current.sedeIds, ...input.sedeIds])];
  if (!canManageEventSedes(user, involved)) {
    return { status: 'forbidden', error: 'No tienes permiso para gestionar todas las sedes implicadas.' };
  }

  const parsed = validateEventInput(input);
  if ('error' in parsed) return { status: 'invalid', error: parsed.error };

  const duplicate = await dependencies.events.findBySlug(parsed.fields.slug);
  if (duplicate && duplicate.id !== eventId) {
    return { status: 'invalid', error: 'Ya existe un evento con ese identificador.' };
  }

  const uploaded = await uploadEventCover(cover, dependencies.storage);
  const data: EventWriteData = {
    ...parsed.fields,
    coverKey: uploaded?.key ?? current.coverKey,
    coverMime: uploaded?.mime ?? current.coverMime,
    coverSize: uploaded?.size ?? current.coverSize,
    authorId: current.authorId,
  };

  try {
    const event = await dependencies.events.update(eventId, data);
    if (uploaded && current.coverKey && current.coverKey !== uploaded.key) {
      await dependencies.storage.delete(current.coverKey).catch(() => undefined);
    }
    return { status: 'ok', event };
  } catch {
    if (uploaded) await dependencies.storage.delete(uploaded.key).catch(() => undefined);
    return { status: 'invalid', error: 'No se pudo guardar el evento. Inténtalo de nuevo.' };
  }
}
