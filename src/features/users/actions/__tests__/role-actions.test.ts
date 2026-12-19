import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as null | typeof superadmin,
  update: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
}));
vi.mock('@/features/users/application/update-user-role', () => ({
  updateUserRole: state.update,
}));
vi.mock('../user-management-repository', () => ({
  PrismaUserManagementRepository: class {},
}));

import { revalidatePath } from 'next/cache';
import { updateUserRoleAction } from '../role-actions';

function form(role = 'VIEWER'): FormData {
  const data = new FormData();
  data.set('userId', 'u-1');
  data.set('role', role);
  return data;
}

describe('updateUserRoleAction invocada directmente', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
    state.update.mockResolvedValue({ status: 'ok' });
  });

  it('rechaza a un ADMIN de sede antes de escribir', async () => {
    state.user = sedeAdmin;

    await expect(updateUserRoleAction({ error: null, success: null }, form())).resolves.toMatchObject({
      error: /No tienes permiso/,
    });
    expect(state.update).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('acepta al superadmin y revalida el listado', async () => {
    state.user = superadmin;

    await expect(updateUserRoleAction({ error: null, success: null }, form())).resolves.toEqual({
      error: null,
      success: 'Rol actualizado.',
    });
    expect(state.update).toHaveBeenCalledTimes(1);
    expect(revalidatePath).toHaveBeenCalledWith('/admin/usuarios');
  });
});
