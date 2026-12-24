import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';
import type {
  AssignableRole,
  ManagedUser,
} from '../../data/user-management-repository';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  userError: null as Error | null,
  updateError: null as Error | null,
  rows: [] as ManagedUser[],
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
vi.mock('../../data/user-management-repository', () => ({
  PrismaUserManagementRepository: class {
    listForScope = async (scope: string | null) =>
      state.rows.filter((row) => scope === null || row.sedeId === scope);
    findById = async (id: string) => state.rows.find((row) => row.id === id) ?? null;
    updateRole = async (id: string, role: AssignableRole) => {
      if (state.updateError) throw state.updateError;
      const row = state.rows.find((item) => item.id === id && !item.isSuperadmin);
      if (!row) throw new Error('No se puede modificar el superadministrador.');
      row.role = role;
    };
  },
}));

import { updateUserRoleAction } from '../role-actions';

const INITIAL = { error: null, success: null };

function form(role = 'VIEWER'): FormData {
  const data = new FormData();
  data.set('userId', 'u-1');
  data.set('role', role);
  return data;
}

function managedUser(overrides: Partial<ManagedUser> = {}): ManagedUser {
  return {
    id: 'u-1',
    name: 'Ana Pérez',
    email: 'ana@gracia.org',
    role: 'PASTOR',
    isSuperadmin: false,
    sedeId: 'sede-1',
    sedeName: 'Templo Principal',
    ...overrides,
  };
}

function expectAdminLayoutRevalidated() {
  expect(revalidatePath).toHaveBeenCalledTimes(1);
  expect(revalidatePath).toHaveBeenCalledWith('/(admin)/admin', 'layout');
}

describe('updateUserRoleAction invocada directamente', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.user = superadmin;
    state.userError = null;
    state.updateError = null;
    state.rows = [managedUser()];
  });

  it('rechaza a un ADMIN de sede antes de escribir y sin revalidar', async () => {
    state.user = sedeAdmin;

    await expect(updateUserRoleAction(INITIAL, form())).resolves.toMatchObject({
      error: /No tienes permiso/,
      success: null,
    });
    expect(state.rows[0].role).toBe('PASTOR');
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('el superadmin cambia el rol persistido y revalida el layout admin', async () => {
    await expect(updateUserRoleAction(INITIAL, form('VIEWER'))).resolves.toEqual({
      error: null,
      success: 'Rol actualizado.',
    });

    expect(state.rows[0].role).toBe('VIEWER');
    expectAdminLayoutRevalidated();
    expect(revalidatePath).not.toHaveBeenCalledWith('/admin/usuarios');
  });

  it('un rol inválido o usuario inexistente falla sin mutar ni revalidar', async () => {
    await expect(updateUserRoleAction(INITIAL, form('SUPERADMIN'))).resolves.toMatchObject({
      error: 'Rol no válido.',
      success: null,
    });
    expect(state.rows[0].role).toBe('PASTOR');

    const missing = new FormData();
    missing.set('userId', 'u-inexistente');
    missing.set('role', 'ADMIN');
    await expect(updateUserRoleAction(INITIAL, missing)).resolves.toMatchObject({
      error: 'Usuario no encontrado.',
      success: null,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un fallo de sesión o de repositorio devuelve error genérico sin revalidar ni éxito', async () => {
    state.userError = new Error('BD caída');
    await expect(updateUserRoleAction(INITIAL, form())).resolves.toEqual({
      error: 'No se pudo actualizar el rol. Inténtalo de nuevo.',
      success: null,
    });
    expect(revalidatePath).not.toHaveBeenCalled();

    state.userError = null;
    state.updateError = new Error('SQLITE_CONSTRAINT');
    await expect(updateUserRoleAction(INITIAL, form())).resolves.toEqual({
      error: 'No se pudo actualizar el rol. Inténtalo de nuevo.',
      success: null,
    });
    expect(state.rows[0].role).toBe('PASTOR');
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
