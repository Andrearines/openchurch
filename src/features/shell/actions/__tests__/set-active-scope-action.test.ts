import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSede } from '@/features/sedes/__tests__/fixtures';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';
import type { SessionUser } from '@/features/auth/domain/session';
import { revalidatePath } from 'next/cache';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  get: vi.fn(),
  set: vi.fn(),
  delete: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: state.get, set: state.set, delete: state.delete })),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
}));
vi.mock('@/features/sedes/data/sede-repository', () => ({
  PrismaSedeRepository: class {
    list = async () => [
      makeSede({ id: 'sede-1', slug: 'sede-a', name: 'Sede A' }),
      makeSede({ id: 'sede-2', slug: 'sede-b', name: 'Sede B', isMain: false }),
    ];
  },
}));

import { SCOPE_COOKIE_NAME } from '../../domain/active-scope';
import { setActiveScopeAction } from '../set-active-scope-action';

describe('setActiveScopeAction', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
    state.get.mockImplementation((name: string) =>
      name === 'openchurch_session' ? { name, value: 'tok' } : undefined,
    );
  });

  it('el superadmin guarda el slug elegido en una cookie httpOnly sameSite=lax', async () => {
    state.user = superadmin;

    await setActiveScopeAction('sede-b');

    expect(state.set).toHaveBeenCalledWith(SCOPE_COOKIE_NAME, 'sede-b', {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      path: '/',
    });
    expect(revalidatePath).toHaveBeenCalledWith('/admin/panel');
  });

  it('el superadmin vuelve a Global borrando la cookie', async () => {
    state.user = superadmin;

    await setActiveScopeAction('');

    expect(state.delete).toHaveBeenCalledWith(SCOPE_COOKIE_NAME);
    expect(state.set).not.toHaveBeenCalled();
  });

  it('un usuario de sede no puede cambiar a otra sede ni a Global', async () => {
    state.user = sedeAdmin;

    await setActiveScopeAction('sede-b');
    await setActiveScopeAction('');

    expect(state.set).not.toHaveBeenCalled();
    expect(state.delete).not.toHaveBeenCalled();
  });

  it('un slug inexistente no escribe la cookie', async () => {
    state.user = superadmin;

    await setActiveScopeAction('no-existe');

    expect(state.set).not.toHaveBeenCalled();
  });
});
