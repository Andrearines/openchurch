import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSermon } from '@/features/sermons/__tests__/fixtures';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  scope: null as string | null,
  sermons: [] as ReturnType<typeof makeSermon>[],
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
      state.scope === null
        ? { kind: 'global' }
        : { kind: 'sede', slug: 'sede-a', sedeId: state.scope, name: 'Sede A' };
    return { scope, allowed: [scope], error: null };
  }),
}));
vi.mock('@/features/sermons/data/sermon-repository', () => ({
  PrismaSermonRepository: class {
    list = async (scope: string | null) =>
      state.sermons.filter((sermon) => sermon.sedeId === scope);
  },
}));
vi.mock('@/features/sermons/presentation/sermons-panel', () => ({
  SermonsPanel: ({
    sermons,
    scopeLabel,
    canEdit,
  }: {
    sermons: unknown[];
    scopeLabel: string;
    canEdit: boolean;
  }) => <div>{`Panel ${sermons.length} · ${scopeLabel} · editar=${canEdit}`}</div>,
}));

import AdminPredicasPage from './page';

describe('AdminPredicasPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
    state.scope = null;
    state.sermons = [];
  });

  it('redirige a /login sin sesión', async () => {
    await expect(AdminPredicasPage()).rejects.toThrow('REDIRECT_LOGIN');
  });

  it('el superadmin ve solo las prédicas globales', async () => {
    state.user = superadmin;
    state.sermons = [makeSermon({ sedeId: null }), makeSermon({ id: 's2', sedeId: null })];

    render(await AdminPredicasPage());

    expect(screen.getByText('Panel 2 · Global · editar=true')).toBeVisible();
  });

  it('un editor de sede ve solo las de su ámbito', async () => {
    state.user = sedeAdmin;
    state.scope = 'sede-1';
    state.sermons = [
      makeSermon({ sedeId: 'sede-1' }),
      makeSermon({ id: 's2', sedeId: 'sede-2' }),
    ];

    render(await AdminPredicasPage());

    expect(screen.getByText('Panel 1 · Sede A · editar=true')).toBeVisible();
  });
});
