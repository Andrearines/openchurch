import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { makeRepository, makeSede } from '@/features/sedes/__tests__/fixtures';
import { pastor, sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import type { Sede } from '../../domain/sede';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  userError: null as unknown,
  cookiesError: null as unknown,
  cookieDeleteError: null as Error | null,
  scopeSlug: null as string | null,
  deletedCookies: [] as string[],
  sedes: null as ReturnType<typeof makeRepository> | null,
  storage: null as FakeFileStorageRepository | null,
  storageError: null as Error | null,
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => {
    if (state.cookiesError) throw state.cookiesError;
    return {
      get: (name: string) => {
        if (name === 'openchurch_session') return { name, value: 'tok' };
        if (name === 'openchurch_scope' && state.scopeSlug) {
          return { name, value: state.scopeSlug };
        }
        return undefined;
      },
      delete: (name: string) => {
        if (state.cookieDeleteError) throw state.cookieDeleteError;
        state.deletedCookies.push(name);
        if (name === 'openchurch_scope') state.scopeSlug = null;
      },
    };
  }),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => {
    if (state.userError) throw state.userError;
    return state.user;
  }),
}));
vi.mock('../../data/sede-repository', () => ({
  PrismaSedeRepository: class {
    list = (scope?: string | null) => state.sedes!.repo.list(scope);
    findBySlug = (slug: string) => state.sedes!.repo.findBySlug(slug);
    findById = (id: string) => state.sedes!.repo.findById(id);
    create = (data: Parameters<ReturnType<typeof makeRepository>['repo']['create']>[0]) =>
      state.sedes!.repo.create(data);
    update = (id: string, data: Parameters<ReturnType<typeof makeRepository>['repo']['update']>[1]) =>
      state.sedes!.repo.update(id, data);
    clearMain = () => state.sedes!.repo.clearMain();
    deleteEligible = (id: string) => state.sedes!.repo.deleteEligible(id);
    transaction = <T,>(callback: (repository: unknown) => Promise<T>) =>
      state.sedes!.repo.transaction(async () => callback(this));
  },
}));
vi.mock('@/features/storage/data/rustfs-file-storage-repository', () => ({
  rustfsConfigFromEnv: () => ({}),
  RustfsFileStorageRepository: class {
    put = (key: string, body: Uint8Array, contentType: string) =>
      state.storage!.put(key, body, contentType);
    get = (key: string, range?: Parameters<FakeFileStorageRepository['get']>[1]) =>
      state.storage!.get(key, range);
    delete = async (key: string) => {
      if (state.storageError) throw state.storageError;
      await state.storage!.delete(key);
    };
  },
}));

import { INITIAL_SEDE_STATE } from '../sede-action-state';
import { deleteSedeAction } from '../sede-actions';

function form(sedeId = 'sede-1'): FormData {
  const data = new FormData();
  data.set('sedeId', sedeId);
  return data;
}

function redirectError(url: string): Error & { digest: string } {
  return Object.assign(new Error(`NEXT_REDIRECT ${url}`), {
    digest: `NEXT_REDIRECT;replace;${url};303;`,
  });
}

function rowsWithLogo(): Sede[] {
  return [
    makeSede({
      id: 'sede-1',
      slug: 'templo-principal',
      logoKey: 'sedes/templo-principal/logo.png',
      logoMime: 'image/png',
      logoSize: 3,
      isMain: true,
    }),
    makeSede({ id: 'sede-2', slug: 'capilla-norte', name: 'Capilla Norte', isMain: false }),
  ];
}

function expectLayoutsRevalidated() {
  expect(revalidatePath).toHaveBeenCalledTimes(2);
  expect(revalidatePath).toHaveBeenNthCalledWith(1, '/(admin)/admin', 'layout');
  expect(revalidatePath).toHaveBeenNthCalledWith(2, '/(public)/web', 'layout');
}

describe('deleteSedeAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.user = superadmin;
    state.userError = null;
    state.cookiesError = null;
    state.cookieDeleteError = null;
    state.scopeSlug = 'templo-principal';
    state.deletedCookies = [];
    state.sedes = makeRepository(rowsWithLogo());
    state.storage = new FakeFileStorageRepository();
    state.storageError = null;
  });

  it('elimina la sede principal vacía, promueve otra, retira su logo, limpia el ámbito y revalida layouts', async () => {
    await state.storage!.put('sedes/templo-principal/logo.png', new Uint8Array([1, 2, 3]), 'image/png');

    const result = await deleteSedeAction(INITIAL_SEDE_STATE, form());

    expect(result).toEqual({ error: null, success: 'Sede “Templo Principal” eliminada.' });
    expect(state.sedes!.rows.map((row) => [row.id, row.isMain])).toEqual([['sede-2', true]]);
    expect(state.storage!.deletedKeys).toEqual(['sedes/templo-principal/logo.png']);
    expect(state.storage!.objects.has('sedes/templo-principal/logo.png')).toBe(false);
    expect(state.deletedCookies).toEqual(['openchurch_scope']);
    expect(state.scopeSlug).toBeNull();
    expectLayoutsRevalidated();
  });

  it('conserva la cookie cuando la sede eliminada no era el ámbito activo', async () => {
    state.scopeSlug = 'capilla-norte';

    const result = await deleteSedeAction(INITIAL_SEDE_STATE, form());

    expect(result).toEqual({ error: null, success: 'Sede “Templo Principal” eliminada.' });
    expect(state.deletedCookies).toEqual([]);
    expect(state.scopeSlug).toBe('capilla-norte');
    expectLayoutsRevalidated();

    state.scopeSlug = null;
    state.sedes = makeRepository(rowsWithLogo());
    await expect(deleteSedeAction(INITIAL_SEDE_STATE, form())).resolves.toEqual({
      error: null,
      success: 'Sede “Templo Principal” eliminada.',
    });
    expect(state.deletedCookies).toEqual([]);
  });

  it('devuelve conflicto sin borrar, tocar logo, limpiar cookie ni revalidar cuando hay dependencias', async () => {
    state.sedes = makeRepository(rowsWithLogo(), { blocked: ['sede-1'] });
    await state.storage!.put('sedes/templo-principal/logo.png', new Uint8Array([1]), 'image/png');

    const result = await deleteSedeAction(INITIAL_SEDE_STATE, form());

    expect(result.error).toMatch(/No se puede eliminar/);
    expect(result.error).toMatch(/donaciones/);
    expect(result.success).toBeNull();
    expect(state.sedes!.rows).toHaveLength(2);
    expect(state.storage!.objects.has('sedes/templo-principal/logo.png')).toBe(true);
    expect(state.deletedCookies).toEqual([]);
    expect(state.scopeSlug).toBe('templo-principal');
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each<[string, SessionUser | null]>([
    ['admin de sede', sedeAdmin],
    ['pastor', pastor],
    ['observador', viewer],
    ['sin sesión', null],
  ])('rechaza a %s sin borrar, limpiar cookie ni revalidar', async (_name, user) => {
    state.user = user;

    const result = await deleteSedeAction(INITIAL_SEDE_STATE, form());

    expect(result).toEqual({
      error: 'No tienes permiso para gestionar sedes.',
      success: null,
    });
    expect(state.sedes!.rows).toHaveLength(2);
    expect(state.deletedCookies).toEqual([]);
    expect(state.storage!.deletedKeys).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('devuelve notfound sin efectos cuando la sede no existe', async () => {
    state.scopeSlug = 'templo-principal';

    const result = await deleteSedeAction(INITIAL_SEDE_STATE, form('no-existe'));

    expect(result).toEqual({ error: 'No se encontró la sede.', success: null });
    expect(state.sedes!.rows).toHaveLength(2);
    expect(state.deletedCookies).toEqual([]);
    expect(state.scopeSlug).toBe('templo-principal');
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('devuelve error genérico sin secretos ante fallo de BD, sesión o cookies sin revalidar', async () => {
    state.sedes!.repo.deleteEligible = async () => {
      throw new Error('DATABASE_URL=postgres://usuario:clave@host/db');
    };

    const dbFailure = await deleteSedeAction(INITIAL_SEDE_STATE, form());
    expect(dbFailure).toEqual({
      error: 'No se pudo eliminar la sede. Inténtalo de nuevo.',
      success: null,
    });
    expect(dbFailure.error).not.toMatch(/DATABASE_URL|clave/);
    expect(state.sedes!.rows).toHaveLength(2);
    expect(state.deletedCookies).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();

    state.userError = new Error('SMTP_PASS=secreto');
    const sessionFailure = await deleteSedeAction(INITIAL_SEDE_STATE, form());
    expect(sessionFailure).toEqual({
      error: 'No se pudo eliminar la sede. Inténtalo de nuevo.',
      success: null,
    });
    expect(sessionFailure.error).not.toMatch(/SMTP_PASS|secreto/);
    expect(state.sedes!.rows).toHaveLength(2);
    expect(revalidatePath).not.toHaveBeenCalled();

    state.userError = null;
    state.cookiesError = new Error('cookie store caído');
    const cookieFailure = await deleteSedeAction(INITIAL_SEDE_STATE, form());
    expect(cookieFailure).toEqual({
      error: 'No se pudo eliminar la sede. Inténtalo de nuevo.',
      success: null,
    });
    expect(state.sedes!.rows).toHaveLength(2);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un fallo de storage tras borrar en BD devuelve error genérico sin éxito ni revalidar', async () => {
    state.storageError = new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');

    const result = await deleteSedeAction(INITIAL_SEDE_STATE, form());

    expect(result).toEqual({
      error: 'No se pudo eliminar la sede. Inténtalo de nuevo.',
      success: null,
    });
    expect(result.error).not.toMatch(/RUSTFS|secreto/);
    expect(state.sedes!.rows.map((row) => row.id)).toEqual(['sede-2']);
    expect(state.deletedCookies).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un fallo al limpiar la cookie no invalida el borrado ya confirmado', async () => {
    state.cookieDeleteError = new Error('No se pudo borrar la cookie');

    const result = await deleteSedeAction(INITIAL_SEDE_STATE, form());

    expect(result).toEqual({ error: null, success: 'Sede “Templo Principal” eliminada.' });
    expect(state.sedes!.rows.map((row) => row.id)).toEqual(['sede-2']);
    expectLayoutsRevalidated();
  });

  it('propaga NEXT_REDIRECT sin borrar ni revalidar', async () => {
    const signal = redirectError('/login');
    state.userError = signal;

    await expect(deleteSedeAction(INITIAL_SEDE_STATE, form())).rejects.toBe(signal);
    expect(state.sedes!.rows).toHaveLength(2);
    expect(state.deletedCookies).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
