import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeProject } from '@/features/projects/__tests__/fixtures';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({ user: null as SessionUser | null, scope: null as string | null }));
const list = vi.hoisted(() => ({ fn: vi.fn() }));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/navigation', () => ({
  redirect: vi.fn(() => {
    throw new Error('REDIRECT_LOGIN');
  }),
}));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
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
vi.mock('@/features/projects/data/project-repository', () => ({
  PrismaProjectRepository: class {
    list = list.fn;
  },
}));
vi.mock('@/features/sedes/data/sede-repository', () => ({
  PrismaSedeRepository: class {
    list = async () => [{ id: 'sede-1', name: 'Sede A' }];
  },
}));
vi.mock('@/features/setup/data/site-read-repository', () => ({
  getChurchBrand: vi.fn(async () => ({ currency: 'COP' })),
}));
vi.mock('@/features/projects/presentation/projects-panel', () => ({
  ProjectsPanel: ({ projects, currency, canManage }: { projects: unknown[]; currency: string; canManage: boolean }) => (
    <div>{`Panel ${projects.length} · ${currency} · editar=${canManage}`}</div>
  ),
}));

import AdminProyectosPage from './page';

describe('AdminProyectosPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
    state.scope = null;
    list.fn.mockResolvedValue([]);
  });

  it('redirige a /login sin sesión', async () => {
    await expect(AdminProyectosPage()).rejects.toThrow('REDIRECT_LOGIN');
  });

  it('lista proyectos del ámbito con la moneda real', async () => {
    state.user = superadmin;
    list.fn.mockResolvedValue([makeProject()]);

    render(await AdminProyectosPage());

    expect(list.fn).toHaveBeenCalledWith(null);
    expect(screen.getByText('Panel 1 · COP · editar=true')).toBeVisible();
  });

  it('acota el listado del editor de sede', async () => {
    state.user = sedeAdmin;
    state.scope = 'sede-1';

    render(await AdminProyectosPage());

    expect(list.fn).toHaveBeenCalledWith('sede-1');
    expect(screen.getByText('Panel 0 · COP · editar=true')).toBeVisible();
  });
});
