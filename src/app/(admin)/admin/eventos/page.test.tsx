import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
vi.mock('@/features/events/data/event-repository', () => ({
  PrismaEventRepository: class {
    list = list.fn;
  },
}));
vi.mock('@/features/sedes/data/sede-repository', () => ({
  PrismaSedeRepository: class {
    list = async () => [{ id: 'sede-1', name: 'Sede A' }];
  },
}));
vi.mock('@/features/events/presentation/events-calendar', () => ({
  EventsCalendar: ({ canManage }: { canManage: boolean }) => (
    <div>{`Calendario editable=${canManage}`}</div>
  ),
}));

import AdminEventosPage from './page';

function params(month?: string): { searchParams: Promise<{ month?: string }> } {
  return { searchParams: Promise.resolve(month ? { month } : {}) };
}

describe('AdminEventosPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
    state.scope = null;
    list.fn.mockResolvedValue([]);
  });

  it('redirige a /login sin sesión', async () => {
    await expect(AdminEventosPage(params())).rejects.toThrow('REDIRECT_LOGIN');
  });

  it('lista eventos del ámbito y mes pedido', async () => {
    state.user = superadmin;

    render(await AdminEventosPage(params('2026-12')));

    expect(list.fn).toHaveBeenCalledTimes(1);
    expect(list.fn.mock.calls[0][0]).toBeNull();
    expect(list.fn.mock.calls[0][1]).toEqual(new Date('2026-12-01T00:00:00.000Z'));
    expect(screen.getByText('Calendario editable=true')).toBeVisible();
  });

  it('un editor de sede ve su ámbito', async () => {
    state.user = sedeAdmin;
    state.scope = 'sede-1';

    render(await AdminEventosPage(params('2026-12')));

    expect(list.fn.mock.calls[0][0]).toBe('sede-1');
    expect(screen.getByText('Calendario editable=true')).toBeVisible();
  });
});
