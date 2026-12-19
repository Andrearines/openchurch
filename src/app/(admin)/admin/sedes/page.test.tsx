import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSede } from '@/features/sedes/__tests__/fixtures';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';
import type { SessionUser } from '@/features/auth/domain/session';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  sedes: [] as ReturnType<typeof makeSede>[],
}));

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
  resolveScopeFromRequest: vi.fn(async () => {
    const scope =
      state.user?.isSuperadmin || !state.user?.sedeId
        ? { kind: 'global' }
        : { kind: 'sede', slug: 'templo-principal', sedeId: state.user.sedeId, name: 'Templo' };
    return { scope, allowed: [scope], error: null };
  }),
}));
vi.mock('@/features/sedes/data/sede-repository', () => ({
  PrismaSedeRepository: class {
    list = async (scope?: string | null) =>
      scope ? state.sedes.filter((sede) => sede.id === scope) : state.sedes;
  },
}));
vi.mock('@/features/sedes/presentation/sedes-manager', () => ({
  SedesManager: ({ sedes, canManage }: { sedes: unknown[]; canManage: boolean }) => (
    <div>{`Gestor con ${sedes.length} sedes, gestionar=${canManage}`}</div>
  ),
}));

import AdminSedesPage from './page';

describe('AdminSedesPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
    state.sedes = [];
  });

  it('redirige a /login sin sesión', async () => {
    await expect(AdminSedesPage()).rejects.toThrow('REDIRECT_LOGIN');
  });

  it('el superadmin gestiona el listado real de sedes', async () => {
    state.user = superadmin;
    state.sedes = [makeSede(), makeSede({ id: 'sede-2', slug: 'otra' })];

    render(await AdminSedesPage());

    expect(screen.getByRole('heading', { level: 1, name: 'Sedes' })).toBeVisible();
    expect(screen.getByText('Gestor con 2 sedes, gestionar=true')).toBeVisible();
  });

  it('un rol de sede ve el listado pero no puede gestionar', async () => {
    state.user = sedeAdmin;
    state.sedes = [makeSede()];

    render(await AdminSedesPage());

    expect(screen.getByText('Gestor con 1 sedes, gestionar=false')).toBeVisible();
  });
});
