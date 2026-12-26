import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import { makeSermon, NOW } from '../../__tests__/fixtures';
import type { Sermon } from '../../domain/sermon';

const state = vi.hoisted(() => ({
  rows: [] as Sermon[],
  calls: [] as string[],
  user: null as SessionUser | null,
  userError: null as unknown,
  scope: null as string | null,
  dbDeleteError: null as Error | null,
  storageError: null as Error | null,
  storage: null as FakeFileStorageRepository | null,
}));

function matches(row: Sermon, where: Record<string, unknown>): boolean {
  return Object.entries(where).every(
    ([key, value]) => (row as unknown as Record<string, unknown>)[key] === value,
  );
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
vi.mock('@/features/shell/application/scope-resolver', () => ({
  resolveScopeFromRequest: vi.fn(async () => ({
    scope:
      state.scope === null
        ? { kind: 'global' }
        : { kind: 'sede', slug: 'sede-a', sedeId: state.scope, name: 'Sede A' },
    allowed: [],
    error: null,
  })),
}));
vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    sermon: {
      findMany: vi.fn(async ({ where }: { where: Record<string, unknown> }) =>
        state.rows.filter((row) => matches(row, where)).map((row) => ({ ...row })),
      ),
      findFirst: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
        const found = state.rows.find((row) => matches(row, where));
        return found ? { ...found } : null;
      }),
      deleteMany: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
        if (state.dbDeleteError) throw state.dbDeleteError;
        const before = state.rows.length;
        const remaining = state.rows.filter((row) => !matches(row, where));
        state.rows.splice(0, state.rows.length, ...remaining);
        const count = before - remaining.length;
        if (count > 0) state.calls.push('db:delete');
        return { count };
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

import { PrismaSermonRepository } from '../../data/sermon-repository';
import { PrismaPublicSermonRepository } from '../../data/public-sermon-repository';
import { deleteSermonAction } from '../sermon-actions';

const INITIAL = { error: null, success: null };

function form(sermonId = 'sermon-1'): FormData {
  const data = new FormData();
  data.set('sermonId', sermonId);
  return data;
}

function redirectErrorFor(url: string): Error & { digest: string } {
  return Object.assign(new Error(`NEXT_REDIRECT ${url}`), {
    digest: `NEXT_REDIRECT;replace;${url};303;`,
  });
}

describe('deleteSermonAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.rows = [];
    state.calls = [];
    state.user = sedeAdmin;
    state.userError = null;
    state.scope = 'sede-1';
    state.dbDeleteError = null;
    state.storageError = null;
    state.storage = new FakeFileStorageRepository();
  });

  it('borra registro, portada y audio, revalida admin y público y deja listados frescos', async () => {
    state.rows = [
      makeSermon({
        id: 'sermon-1',
        title: 'Prédica publicada',
        slug: 'predica-publicada',
        status: 'published',
        publishedAt: NOW,
        audioKey: 'sermons/audio.mp3',
        coverKey: 'logos/cover.png',
        sedeId: 'sede-1',
      }),
      makeSermon({ id: 'sermon-2', title: 'Otra sede', sedeId: 'sede-2' }),
    ];
    await state.storage!.put('sermons/audio.mp3', new Uint8Array([1, 2]), 'audio/mpeg');
    await state.storage!.put('logos/cover.png', new Uint8Array([3]), 'image/png');
    const publicRepository = new PrismaPublicSermonRepository();
    expect(await publicRepository.listPublished('sede-1')).toHaveLength(1);

    const result = await deleteSermonAction(INITIAL, form());

    expect(result).toEqual({ error: null, success: 'Prédica eliminada.' });
    expect(state.calls).toEqual([
      'db:delete',
      'storage:logos/cover.png',
      'storage:sermons/audio.mp3',
    ]);
    expect(state.storage!.objects.has('logos/cover.png')).toBe(false);
    expect(state.storage!.objects.has('sermons/audio.mp3')).toBe(false);
    expect(revalidatePath).toHaveBeenCalledTimes(2);
    expect(revalidatePath).toHaveBeenNthCalledWith(1, '/(admin)/admin', 'layout');
    expect(revalidatePath).toHaveBeenNthCalledWith(2, '/(public)/web', 'layout');
    expect(revalidatePath).not.toHaveBeenCalledWith('/admin/predicas');

    const adminRepository = new PrismaSermonRepository();
    expect(await adminRepository.list('sede-1')).toEqual([]);
    expect(await adminRepository.list('sede-2')).toHaveLength(1);
    expect(await publicRepository.listPublished('sede-1')).toEqual([]);
    expect(await publicRepository.findPublishedBySlug('predica-publicada', 'sede-1')).toBeNull();
  });

  it('el superadmin elimina en Global y revalida los layouts', async () => {
    state.user = superadmin;
    state.scope = null;
    state.rows = [
      makeSermon({ id: 'sermon-global', sedeId: null, coverKey: null }),
    ];
    await state.storage!.put('sermons/audio.mp3', new Uint8Array([1]), 'audio/mpeg');

    await expect(deleteSermonAction(INITIAL, form('sermon-global'))).resolves.toEqual({
      error: null,
      success: 'Prédica eliminada.',
    });
    expect(state.rows).toHaveLength(0);
    expect(state.calls).toEqual(['db:delete', 'storage:sermons/audio.mp3']);
    expect(revalidatePath).toHaveBeenCalledTimes(2);
  });

  it.each<[string, SessionUser | null, string | null]>([
    ['viewer', viewer, 'sede-1'],
    ['sin sesión', null, 'sede-1'],
    ['editor de sede en Global', sedeAdmin, null],
    ['editor de sede en ámbito ajeno', sedeAdmin, 'sede-2'],
  ])('rechaza a %s sin borrar ni revalidar', async (_name, user, scope) => {
    state.user = user;
    state.scope = scope;
    state.rows = [
      makeSermon({
        id: 'sermon-1',
        sedeId: 'sede-1',
        audioKey: 'sermons/audio.mp3',
        coverKey: 'logos/cover.png',
      }),
    ];
    await state.storage!.put('sermons/audio.mp3', new Uint8Array([1]), 'audio/mpeg');
    await state.storage!.put('logos/cover.png', new Uint8Array([2]), 'image/png');

    const result = await deleteSermonAction(INITIAL, form());

    expect(result).toEqual({
      error: 'No tienes permiso para eliminar en este ámbito.',
      success: null,
    });
    expect(state.rows).toHaveLength(1);
    expect(state.calls).toEqual([]);
    expect(state.storage!.deletedKeys).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('no borra una prédica de otra sede ni sus binarios', async () => {
    state.rows = [
      makeSermon({
        id: 'sermon-2',
        sedeId: 'sede-2',
        audioKey: 'sermons/ajena.mp3',
        coverKey: 'logos/ajena.png',
      }),
    ];
    await state.storage!.put('sermons/ajena.mp3', new Uint8Array([1]), 'audio/mpeg');
    await state.storage!.put('logos/ajena.png', new Uint8Array([2]), 'image/png');

    const result = await deleteSermonAction(INITIAL, form('sermon-2'));

    expect(result).toEqual({
      error: 'No se encontró la prédica en este ámbito.',
      success: null,
    });
    expect(state.rows).toHaveLength(1);
    expect(state.calls).toEqual([]);
    expect(state.storage!.objects.has('sermons/ajena.mp3')).toBe(true);
    expect(state.storage!.objects.has('logos/ajena.png')).toBe(true);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('informa si la prédica no existe sin tocar storage ni revalidar', async () => {
    const result = await deleteSermonAction(INITIAL, form('inexistente'));

    expect(result).toEqual({
      error: 'No se encontró la prédica en este ámbito.',
      success: null,
    });
    expect(state.calls).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un fallo de BD no borra binarios, no revalida ni filtra secretos', async () => {
    state.rows = [
      makeSermon({
        id: 'sermon-1',
        sedeId: 'sede-1',
        audioKey: 'sermons/audio.mp3',
        coverKey: 'logos/cover.png',
      }),
    ];
    await state.storage!.put('sermons/audio.mp3', new Uint8Array([1]), 'audio/mpeg');
    await state.storage!.put('logos/cover.png', new Uint8Array([2]), 'image/png');
    state.dbDeleteError = new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');

    const result = await deleteSermonAction(INITIAL, form());

    expect(result).toEqual({
      error: 'No se pudo eliminar la prédica. Inténtalo de nuevo.',
      success: null,
    });
    expect(result.error).not.toMatch(/secreto|RUSTFS/i);
    expect(state.rows).toHaveLength(1);
    expect(state.calls).toEqual([]);
    expect(state.storage!.deletedKeys).toEqual([]);
    expect(state.storage!.objects.has('sermons/audio.mp3')).toBe(true);
    expect(state.storage!.objects.has('logos/cover.png')).toBe(true);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un fallo de storage devuelve error genérico sin mostrar éxito ni revalidar', async () => {
    state.rows = [
      makeSermon({
        id: 'sermon-1',
        sedeId: 'sede-1',
        audioKey: 'sermons/audio.mp3',
        coverKey: 'logos/cover.png',
      }),
    ];
    await state.storage!.put('sermons/audio.mp3', new Uint8Array([1]), 'audio/mpeg');
    await state.storage!.put('logos/cover.png', new Uint8Array([2]), 'image/png');
    state.storageError = new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');

    const result = await deleteSermonAction(INITIAL, form());

    expect(result).toEqual({
      error: 'No se pudo eliminar la prédica. Inténtalo de nuevo.',
      success: null,
    });
    expect(result.error).not.toMatch(/secreto|RUSTFS/i);
    expect(state.calls).toEqual([
      'db:delete',
      'storage:logos/cover.png',
      'storage:sermons/audio.mp3',
    ]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('una excepción de sesión devuelve error genérico sin revalidar ni filtrar secretos', async () => {
    state.userError = new Error('DATABASE_URL=postgres://usuario:clave@host/db');
    state.rows = [makeSermon({ id: 'sermon-1', sedeId: 'sede-1' })];

    const result = await deleteSermonAction(INITIAL, form());

    expect(result).toEqual({
      error: 'No se pudo eliminar la prédica. Inténtalo de nuevo.',
      success: null,
    });
    expect(result.error).not.toMatch(/clave|postgres|DATABASE_URL/i);
    expect(state.rows).toHaveLength(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('propaga NEXT_REDIRECT sin convertirlo en error ni revalidar', async () => {
    const redirectSignal = redirectErrorFor('/admin/panel');
    state.userError = redirectSignal;

    await expect(deleteSermonAction(INITIAL, form())).rejects.toBe(redirectSignal);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(state.calls).toEqual([]);
  });
});
