import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import { makeEvent, NOW } from '../../__tests__/fixtures';
import type { Event } from '../../domain/event';

interface JoinRow {
  eventId: string;
  sedeId: string;
}

const state = vi.hoisted(() => ({
  rows: [] as Event[],
  joins: [] as JoinRow[],
  calls: [] as string[],
  user: null as SessionUser | null,
  userError: null as unknown,
  dbDeleteError: null as Error | null,
  storageError: null as Error | null,
  storage: null as FakeFileStorageRepository | null,
}));

function joinIds(eventId: string): string[] {
  return state.joins.filter((join) => join.eventId === eventId).map((join) => join.sedeId);
}

function matchesWhere(event: Event, where?: Record<string, unknown>): boolean {
  if (!where) return true;
  for (const [key, value] of Object.entries(where)) {
    if (key === 'startsAt' && value && typeof value === 'object') {
      const range = value as { gte?: Date; lt?: Date };
      if (range.gte && event.startsAt < range.gte) return false;
      if (range.lt && event.startsAt >= range.lt) return false;
      continue;
    }
    if (key === 'sedes' && value && typeof value === 'object') {
      const filter = value as { some?: { id: string }; none?: Record<string, never> };
      const ids = joinIds(event.id);
      if (filter.some && !ids.includes(filter.some.id)) return false;
      if (filter.none && ids.length > 0) return false;
      continue;
    }
    if ((event as unknown as Record<string, unknown>)[key] !== value) return false;
  }
  return true;
}

function asRow(event: Event, include?: { sedes?: unknown }) {
  const { sedeIds: _sedeIds, ...rest } = event;
  if (!include?.sedes) return { ...rest };
  return { ...rest, sedes: joinIds(event.id).map((id) => ({ id })) };
}

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => {
    if (state.userError) throw state.userError;
    return state.user;
  }),
}));
vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    event: {
      findMany: vi.fn(
        async ({
          where,
          include,
        }: {
          where?: Record<string, unknown>;
          include?: { sedes?: unknown };
        }) => state.rows.filter((row) => matchesWhere(row, where)).map((row) => asRow(row, include)),
      ),
      findUnique: vi.fn(
        async ({ where, include }: { where: { id: string }; include?: { sedes?: unknown } }) => {
          const found = state.rows.find((row) => row.id === where.id);
          return found ? asRow(found, include) : null;
        },
      ),
      findFirst: vi.fn(
        async ({ where, include }: { where?: Record<string, unknown>; include?: { sedes?: unknown } }) => {
          const found = state.rows.find((row) => matchesWhere(row, where));
          return found ? asRow(found, include) : null;
        },
      ),
      deleteMany: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
        if (state.dbDeleteError) throw state.dbDeleteError;
        const removed = state.rows.filter((row) => matchesWhere(row, where));
        if (removed.length === 0) return { count: 0 };
        const removedIds = new Set(removed.map((row) => row.id));
        state.rows.splice(
          0,
          state.rows.length,
          ...state.rows.filter((row) => !removedIds.has(row.id)),
        );
        state.joins.splice(
          0,
          state.joins.length,
          ...state.joins.filter((join) => !removedIds.has(join.eventId)),
        );
        state.calls.push('db:delete');
        return { count: removed.length };
      }),
    },
  },
}));
vi.mock('@/features/storage/data/rustfs-file-storage-repository', () => ({
  rustfsConfigFromEnv: () => ({}),
  RustfsFileStorageRepository: class {
    put = (key: string, body: Uint8Array, contentType: string) =>
      state.storage!.put(key, body, contentType);
    get = (key: string) => state.storage!.get(key);
    delete = async (key: string) => {
      state.calls.push(`storage:${key}`);
      if (state.storageError) throw state.storageError;
      await state.storage!.delete(key);
    };
  },
}));

import { PrismaEventRepository } from '../../data/event-repository';
import { PrismaPublicEventRepository } from '../../data/public-event-repository';
import { deleteEventAction } from '../event-actions';

const INITIAL = { error: null, success: null };
const FROM = new Date('2026-12-01T00:00:00.000Z');
const TO = new Date('2027-01-01T00:00:00.000Z');

function form(eventId = 'event-1'): FormData {
  const data = new FormData();
  data.set('eventId', eventId);
  return data;
}

function redirectErrorFor(url: string): Error & { digest: string } {
  return Object.assign(new Error(`NEXT_REDIRECT ${url}`), {
    digest: `NEXT_REDIRECT;replace;${url};303;`,
  });
}

describe('deleteEventAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.rows = [];
    state.joins = [];
    state.calls = [];
    state.user = sedeAdmin;
    state.userError = null;
    state.dbDeleteError = null;
    state.storageError = null;
    state.storage = new FakeFileStorageRepository();
  });

  it('borra el evento y sus sedes en cascada, luego la portada, revalida y actualiza calendario y público', async () => {
    state.rows = [
      makeEvent({
        id: 'event-1',
        slug: 'evento-uno',
        title: 'Evento uno',
        coverKey: 'events/cover.png',
        sedeIds: ['sede-1'],
      }),
      makeEvent({
        id: 'event-2',
        slug: 'evento-dos',
        title: 'Otra sede',
        sedeIds: ['sede-2'],
        createdAt: NOW,
      }),
    ];
    state.joins = [
      { eventId: 'event-1', sedeId: 'sede-1' },
      { eventId: 'event-2', sedeId: 'sede-2' },
    ];
    await state.storage!.put('events/cover.png', new Uint8Array([1, 2]), 'image/png');
    const publicRepository = new PrismaPublicEventRepository();
    expect(await publicRepository.listPublished('sede-1', FROM, TO)).toHaveLength(1);

    const result = await deleteEventAction(INITIAL, form());

    expect(result).toEqual({ error: null, success: 'Evento eliminado.' });
    expect(state.calls).toEqual(['db:delete', 'storage:events/cover.png']);
    expect(state.storage!.objects.has('events/cover.png')).toBe(false);
    expect(state.rows.map((row) => row.id)).toEqual(['event-2']);
    expect(state.joins).toEqual([{ eventId: 'event-2', sedeId: 'sede-2' }]);
    expect(revalidatePath).toHaveBeenCalledTimes(2);
    expect(revalidatePath).toHaveBeenNthCalledWith(1, '/(admin)/admin', 'layout');
    expect(revalidatePath).toHaveBeenNthCalledWith(2, '/(public)/web', 'layout');

    const adminRepository = new PrismaEventRepository();
    expect(await adminRepository.list('sede-1', FROM, TO)).toEqual([]);
    expect(await adminRepository.list('sede-2', FROM, TO)).toHaveLength(1);
    expect(await publicRepository.listPublished('sede-1', FROM, TO)).toEqual([]);
    expect(await publicRepository.findPublishedBySlug('evento-uno', 'sede-1')).toBeNull();
  });

  it('un evento compartido A+B exige permiso en ambas sedes y al borrar no deja filas huérfanas', async () => {
    state.rows = [
      makeEvent({
        id: 'event-shared',
        title: 'Encuentro compartido',
        coverKey: 'events/shared.png',
        sedeIds: ['sede-1', 'sede-2'],
      }),
    ];
    state.joins = [
      { eventId: 'event-shared', sedeId: 'sede-1' },
      { eventId: 'event-shared', sedeId: 'sede-2' },
    ];
    await state.storage!.put('events/shared.png', new Uint8Array([1]), 'image/png');

    const forbidden = await deleteEventAction(INITIAL, form('event-shared'));

    expect(forbidden).toEqual({
      error: 'No tienes permiso para gestionar todas las sedes implicadas.',
      success: null,
    });
    expect(state.rows).toHaveLength(1);
    expect(state.joins).toHaveLength(2);
    expect(state.calls).toEqual([]);
    expect(state.storage!.objects.has('events/shared.png')).toBe(true);
    expect(revalidatePath).not.toHaveBeenCalled();

    state.user = superadmin;
    const allowed = await deleteEventAction(INITIAL, form('event-shared'));

    expect(allowed).toEqual({ error: null, success: 'Evento eliminado.' });
    expect(state.rows).toHaveLength(0);
    expect(state.joins).toEqual([]);
    expect(state.calls).toEqual(['db:delete', 'storage:events/shared.png']);
    expect(revalidatePath).toHaveBeenCalledTimes(2);
  });

  it('un evento global solo lo elimina el superadmin', async () => {
    state.rows = [makeEvent({ id: 'event-global', sedeIds: [], coverKey: null })];

    const forbidden = await deleteEventAction(INITIAL, form('event-global'));
    expect(forbidden).toEqual({
      error: 'No tienes permiso para gestionar todas las sedes implicadas.',
      success: null,
    });
    expect(state.rows).toHaveLength(1);
    expect(state.calls).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();

    state.user = superadmin;
    const allowed = await deleteEventAction(INITIAL, form('event-global'));
    expect(allowed).toEqual({ error: null, success: 'Evento eliminado.' });
    expect(state.rows).toHaveLength(0);
    expect(state.calls).toEqual(['db:delete']);
    expect(revalidatePath).toHaveBeenCalledTimes(2);
  });

  it.each<[string, SessionUser | null]>([
    ['viewer', viewer],
    ['sin sesión', null],
  ])('rechaza a %s sin borrar ni revalidar', async (_name, user) => {
    state.user = user;
    state.rows = [makeEvent({ id: 'event-1', sedeIds: ['sede-1'], coverKey: 'events/cover.png' })];
    state.joins = [{ eventId: 'event-1', sedeId: 'sede-1' }];
    await state.storage!.put('events/cover.png', new Uint8Array([1]), 'image/png');

    const result = await deleteEventAction(INITIAL, form());

    expect(result).toEqual({
      error: 'No tienes permiso para gestionar todas las sedes implicadas.',
      success: null,
    });
    expect(state.rows).toHaveLength(1);
    expect(state.joins).toHaveLength(1);
    expect(state.calls).toEqual([]);
    expect(state.storage!.objects.has('events/cover.png')).toBe(true);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('informa si el evento no existe sin tocar storage ni revalidar', async () => {
    const result = await deleteEventAction(INITIAL, form('inexistente'));

    expect(result).toEqual({ error: 'No se encontró el evento.', success: null });
    expect(state.calls).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un fallo de BD no borra la portada, no revalida ni filtra secretos', async () => {
    state.rows = [makeEvent({ id: 'event-1', sedeIds: ['sede-1'], coverKey: 'events/cover.png' })];
    state.joins = [{ eventId: 'event-1', sedeId: 'sede-1' }];
    await state.storage!.put('events/cover.png', new Uint8Array([1]), 'image/png');
    state.dbDeleteError = new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');

    const result = await deleteEventAction(INITIAL, form());

    expect(result).toEqual({
      error: 'No se pudo eliminar el evento. Inténtalo de nuevo.',
      success: null,
    });
    expect(result.error).not.toMatch(/secreto|RUSTFS/i);
    expect(state.rows).toHaveLength(1);
    expect(state.joins).toHaveLength(1);
    expect(state.calls).toEqual([]);
    expect(state.storage!.objects.has('events/cover.png')).toBe(true);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un fallo de storage devuelve error genérico sin mostrar éxito ni revalidar', async () => {
    state.rows = [makeEvent({ id: 'event-1', sedeIds: ['sede-1'], coverKey: 'events/cover.png' })];
    state.joins = [{ eventId: 'event-1', sedeId: 'sede-1' }];
    await state.storage!.put('events/cover.png', new Uint8Array([1]), 'image/png');
    state.storageError = new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');

    const result = await deleteEventAction(INITIAL, form());

    expect(result).toEqual({
      error: 'No se pudo eliminar el evento. Inténtalo de nuevo.',
      success: null,
    });
    expect(result.error).not.toMatch(/secreto|RUSTFS/i);
    expect(state.calls).toEqual(['db:delete', 'storage:events/cover.png']);
    expect(state.rows).toHaveLength(0);
    expect(state.joins).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('una excepción de sesión devuelve error genérico sin revalidar ni filtrar secretos', async () => {
    state.userError = new Error('DATABASE_URL=postgres://usuario:clave@host/db');
    state.rows = [makeEvent({ id: 'event-1', sedeIds: ['sede-1'] })];

    const result = await deleteEventAction(INITIAL, form());

    expect(result).toEqual({
      error: 'No se pudo eliminar el evento. Inténtalo de nuevo.',
      success: null,
    });
    expect(result.error).not.toMatch(/clave|postgres|DATABASE_URL/i);
    expect(state.rows).toHaveLength(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('propaga NEXT_REDIRECT sin convertirlo en error ni revalidar', async () => {
    const redirectSignal = redirectErrorFor('/admin/panel');
    state.userError = redirectSignal;

    await expect(deleteEventAction(INITIAL, form())).rejects.toBe(redirectSignal);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(state.calls).toEqual([]);
  });
});
