import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { FileStorageRepository } from '@/features/storage/domain/file-storage-repository';
import { logoExtension, validateLogo, type LogoFile } from '@/features/setup/domain/logo';
import { randomUUID } from 'node:crypto';
import type { EventRepository, EventWriteData } from '../data/event-repository';
import { validateEventInput, type Event, type EventInput } from '../domain/event';

export type EventResult =
  | { status: 'ok'; event: Event }
  | { status: 'invalid' | 'forbidden' | 'notfound'; error: string };

export interface EventDependencies {
  events: EventRepository;
  storage: FileStorageRepository;
}

/** Q-022: un evento compartido exige permiso en TODAS las sedes implicadas; global requiere permiso global. */
export function canManageEventSedes(user: SessionUser | null, sedeIds: readonly string[]): boolean {
  if (!user) return false;
  if (sedeIds.length === 0) return AuthorizationService.can(user, 'manageEvents', null);
  return sedeIds.every((sedeId) => AuthorizationService.can(user, 'manageEvents', sedeId));
}

export async function uploadEventCover(
  cover: LogoFile | null,
  storage: FileStorageRepository,
): Promise<{ key: string; mime: string; size: number } | null> {
  if (!cover) return null;
  const uploaded = {
    key: `events/${randomUUID()}.${logoExtension(cover.mime)}`,
    mime: cover.mime,
    size: cover.size,
  };
  await storage.put(uploaded.key, cover.bytes, cover.mime);
  return uploaded;
}

export async function createEvent(
  user: SessionUser | null,
  input: EventInput,
  cover: LogoFile | null,
  dependencies: EventDependencies,
): Promise<EventResult> {
  if (!canManageEventSedes(user, input.sedeIds)) {
    return { status: 'forbidden', error: 'No tienes permiso para gestionar todas las sedes elegidas.' };
  }

  const parsed = validateEventInput(input);
  if ('error' in parsed) return { status: 'invalid', error: parsed.error };

  const coverError = validateLogo(cover);
  if (coverError) return { status: 'invalid', error: coverError };

  if (await dependencies.events.findBySlug(parsed.fields.slug)) {
    return { status: 'invalid', error: 'Ya existe un evento con ese identificador.' };
  }

  const uploaded = await uploadEventCover(cover, dependencies.storage);
  const data: EventWriteData = {
    ...parsed.fields,
    coverKey: uploaded?.key ?? null,
    coverMime: uploaded?.mime ?? null,
    coverSize: uploaded?.size ?? null,
    authorId: user!.id,
  };

  try {
    return { status: 'ok', event: await dependencies.events.create(data) };
  } catch {
    if (uploaded) await dependencies.storage.delete(uploaded.key).catch(() => undefined);
    return { status: 'invalid', error: 'No se pudo guardar el evento. Inténtalo de nuevo.' };
  }
}
