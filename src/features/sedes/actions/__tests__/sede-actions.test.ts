import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { makeRepository, makeSede } from '@/features/sedes/__tests__/fixtures';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  userError: null as Error | null,
  sedes: null as ReturnType<typeof makeRepository> | null,
  storage: null as FakeFileStorageRepository | null,
}));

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
    delete = (key: string) => state.storage!.delete(key);
  },
}));

import { INITIAL_SEDE_STATE } from '../sede-action-state';
import { createSedeAction, updateSedeAction } from '../sede-actions';

function form(overrides: Record<string, string> = {}): FormData {
  const data = new FormData();
  const values = {
    name: 'Sede Norte',
    slug: 'Sede Norte!',
    location: 'Medellín',
    city: 'Medellín',
    address: '',
    pastorName: 'David Ruiz',
    pastorEmail: 'david@gracia.org',
    sedeId: 'sede-1',
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

function expectLayoutsRevalidated() {
  expect(revalidatePath).toHaveBeenCalledTimes(2);
  expect(revalidatePath).toHaveBeenNthCalledWith(1, '/(admin)/admin', 'layout');
  expect(revalidatePath).toHaveBeenNthCalledWith(2, '/(public)/web', 'layout');
}

describe('sede-actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.user = superadmin;
    state.userError = null;
    state.sedes = makeRepository([makeSede()]);
    state.storage = new FakeFileStorageRepository();
  });

  it('el superadmin crea la sede persistida y revalida admin y público', async () => {
    const result = await createSedeAction(INITIAL_SEDE_STATE, form());

    expect(result).toEqual({ error: null, success: 'Sede “Sede Norte” creada.' });
    expect(state.sedes!.rows).toHaveLength(2);
    expect(state.sedes!.rows[1]).toMatchObject({
      name: 'Sede Norte',
      slug: 'sede-norte',
      pastorName: 'David Ruiz',
      pastorEmail: 'david@gracia.org',
    });
    expectLayoutsRevalidated();

    const listed = await state.sedes!.repo.list();
    expect(listed.map((sede) => sede.slug)).toContain('sede-norte');
  });

  it('rechaza a un rol de sede y a un slug duplicado sin escribir ni revalidar', async () => {
    state.user = sedeAdmin;
    await expect(createSedeAction(INITIAL_SEDE_STATE, form())).resolves.toEqual({
      error: 'No tienes permiso para gestionar sedes.',
      success: null,
    });
    expect(state.sedes!.rows).toHaveLength(1);
    expect(revalidatePath).not.toHaveBeenCalled();

    state.user = superadmin;
    const duplicate = await createSedeAction(
      INITIAL_SEDE_STATE,
      form({ slug: 'templo-principal' }),
    );
    expect(duplicate).toEqual({
      error: 'Ya existe una sede con ese identificador.',
      success: null,
    });
    expect(state.sedes!.rows).toHaveLength(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('edita la sede existente y revalida admin y público con el dato nuevo', async () => {
    const result = await updateSedeAction(
      INITIAL_SEDE_STATE,
      form({
        sedeId: 'sede-1',
        name: 'Templo Renovado',
        slug: 'templo-principal',
        pastorName: 'Pastor Nuevo',
        pastorEmail: 'nuevo@gracia.org',
      }),
    );

    expect(result).toEqual({ error: null, success: 'Sede “Templo Renovado” actualizada.' });
    expect(state.sedes!.rows[0]).toMatchObject({
      id: 'sede-1',
      name: 'Templo Renovado',
      pastorName: 'Pastor Nuevo',
    });
    expectLayoutsRevalidated();

    const updated = await state.sedes!.repo.findById('sede-1');
    expect(updated?.name).toBe('Templo Renovado');
  });

  it('un fallo inesperado de sesión o una entrada inválida no mutan ni revalidan ni muestran éxito', async () => {
    state.userError = new Error('BD no disponible');
    await expect(updateSedeAction(INITIAL_SEDE_STATE, form())).resolves.toEqual({
      error: 'No se pudo guardar la sede. Inténtalo de nuevo.',
      success: null,
    });
    expect(state.sedes!.rows[0].name).toBe('Templo Principal');
    expect(revalidatePath).not.toHaveBeenCalled();

    state.userError = null;
    const invalid = await createSedeAction(
      INITIAL_SEDE_STATE,
      form({ pastorEmail: 'correo-invalido' }),
    );
    expect(invalid).toEqual({
      error: 'Escribe un correo pastoral válido.',
      success: null,
    });
    expect(state.sedes!.rows).toHaveLength(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
