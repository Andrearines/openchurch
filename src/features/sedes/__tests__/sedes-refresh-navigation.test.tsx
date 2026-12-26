import { cleanup, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';
import type { Sede } from '../domain/sede';
import type { SedeRepository } from '../data/sede-repository';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  sedes: [] as Sede[],
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
}));
vi.mock('@/features/shell/application/scope-resolver', () => ({
  resolveScopeFromRequest: vi.fn(async () => {
    const scope = state.user?.isSuperadmin
      ? { kind: 'global' }
      : { kind: 'sede', slug: 'templo-principal', sedeId: state.user?.sedeId ?? 'sede-1', name: 'Templo Principal' };
    return { scope, allowed: [scope], error: null };
  }),
}));
vi.mock('../data/sede-repository', () => ({
  PrismaSedeRepository: class {
    list = async (scope?: string | null) =>
      state.sedes
        .filter((sede) => scope === null || sede.id === scope)
        .map((sede) => ({ ...sede }));
    findBySlug = async (slug: string) => state.sedes.find((s) => s.slug === slug) ?? null;
    findById = async (id: string) => state.sedes.find((s) => s.id === id) ?? null;
    create = async (data: any) => {
      const sede: Sede = { ...data, id: `sede-${state.sedes.length + 1}` };
      state.sedes.push(sede);
      return { ...sede };
    };
    update = async (id: string, data: any) => {
      const index = state.sedes.findIndex((s) => s.id === id);
      if (index < 0) throw new Error('Sede no encontrada');
      state.sedes[index] = { ...state.sedes[index], ...data };
      return { ...state.sedes[index] };
    };
    clearMain = async () => {
      state.sedes.forEach((sede) => { sede.isMain = false; });
    };
    deleteEligible = async (id: string) => {
      const index = state.sedes.findIndex((sede) => sede.id === id);
      if (index < 0) return 'notfound';
      const [removed] = state.sedes.splice(index, 1);
      if (removed.isMain && state.sedes.length > 0) state.sedes[0].isMain = true;
      return 'deleted';
    };
    transaction = async (callback: any) => {
      return callback(this);
    };
  },
}));
vi.mock('@/features/storage/data/rustfs-file-storage-repository', () => ({
  rustfsConfigFromEnv: () => ({}),
  RustfsFileStorageRepository: class {
    put = async () => undefined;
    get = async () => {
      throw new Error('No usado en la prueba');
    };
    delete = async () => undefined;
  },
}));
vi.mock('@/features/sedes/presentation/sedes-manager', () => ({
  SedesManager: ({ sedes, canManage }: { sedes: unknown[]; canManage: boolean }) => (
    <div>{`Gestor con ${sedes.length} sedes, gestionar=${canManage}`}</div>
  ),
}));

import AdminSedesPage from '@/app/(admin)/admin/sedes/page';
import AdminPanelPage from '@/app/(admin)/admin/panel/page';
import { INITIAL_SEDE_STATE } from '../actions/sede-action-state';
import { createSedeAction, deleteSedeAction, updateSedeAction } from '../actions/sede-actions';
import { makeSede } from '@/features/sedes/__tests__/fixtures';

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

describe('navegación conectada de sedes tras acciones', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cleanup();
    state.user = superadmin;
    state.sedes = [makeSede()];
  });

  it('crear sede aparece en AdminSedesPage tras createSedeAction', async () => {
    const result = await createSedeAction(INITIAL_SEDE_STATE, form());
    expect(result).toEqual({ error: null, success: 'Sede “Sede Norte” creada.' });
    expect(revalidatePath).toHaveBeenCalledTimes(2);

    const page = render(await AdminSedesPage());
    expect(screen.getByText('Gestor con 2 sedes, gestionar=true')).toBeVisible();
    page.unmount();
  });

  it('editar sede se refleja en AdminSedesPage tras updateSedeAction', async () => {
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
    expect(revalidatePath).toHaveBeenCalledTimes(2);

    const page = render(await AdminSedesPage());
    expect(screen.getByText('Gestor con 1 sedes, gestionar=true')).toBeVisible();
    page.unmount();
  });

  it('eliminar una sede vacía la retira de AdminSedesPage tras deleteSedeAction', async () => {
    state.sedes = [
      makeSede({ id: 'sede-1', slug: 'templo-principal' }),
      makeSede({ id: 'sede-2', slug: 'capilla-norte', name: 'Capilla Norte', isMain: false }),
    ];

    const result = await deleteSedeAction(INITIAL_SEDE_STATE, form());
    expect(result).toEqual({ error: null, success: 'Sede “Templo Principal” eliminada.' });
    expect(revalidatePath).toHaveBeenCalledTimes(2);

    const page = render(await AdminSedesPage());
    expect(screen.getByText('Gestor con 1 sedes, gestionar=true')).toBeVisible();
    expect(state.sedes.map((sede) => [sede.id, sede.isMain])).toEqual([['sede-2', true]]);
    page.unmount();
  });

  it('un rol de sede no puede crear, actualizar ni eliminar sedes', async () => {
    state.user = sedeAdmin;

    const created = await createSedeAction(INITIAL_SEDE_STATE, form());
    expect(created).toEqual({ error: 'No tienes permiso para gestionar sedes.', success: null });
    expect(revalidatePath).not.toHaveBeenCalled();

    const updated = await updateSedeAction(
      INITIAL_SEDE_STATE,
      form({ sedeId: 'sede-1', name: 'Intento fallido' }),
    );
    expect(updated).toEqual({ error: 'No tienes permiso para gestionar sedes.', success: null });
    expect(revalidatePath).not.toHaveBeenCalled();

    const removed = await deleteSedeAction(INITIAL_SEDE_STATE, form());
    expect(removed).toEqual({ error: 'No tienes permiso para gestionar sedes.', success: null });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(state.sedes.map((sede) => sede.id)).toEqual(['sede-1']);

    const page = render(await AdminSedesPage());
    expect(screen.getByText('Gestor con 1 sedes, gestionar=false')).toBeVisible();
    page.unmount();
  });

  it('aislamiento: sede global vs sede específica en AdminSedesPage', async () => {
    state.user = superadmin;
    state.sedes = [
      makeSede({ id: 'sede-1', name: 'Templo Principal', slug: 'templo-principal' }),
      makeSede({ id: 'sede-2', name: 'Capilla Norte', slug: 'capilla-norte' }),
    ];

    const page = render(await AdminSedesPage());
    expect(screen.getByText('Gestor con 2 sedes, gestionar=true')).toBeVisible();
    page.unmount();

    state.user = sedeAdmin;
    const pageSede = render(await AdminSedesPage());
    expect(screen.getByText('Gestor con 1 sedes, gestionar=false')).toBeVisible();
    pageSede.unmount();
  });
});
