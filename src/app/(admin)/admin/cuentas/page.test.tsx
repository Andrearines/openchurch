import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeAccount } from '@/features/donations/__tests__/fixtures';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  scope: null as string | null,
  accounts: [] as ReturnType<typeof makeAccount>[],
}));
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
vi.mock('@/features/sedes/data/sede-repository', () => ({
  PrismaSedeRepository: class {
    list = async () => [
      { id: 'sede-1', name: 'Sede A' },
      { id: 'sede-2', name: 'Sede B' },
    ];
  },
}));
vi.mock('@/features/donations/data/bank-account-repository', () => ({
  PrismaBankAccountRepository: class {
    list = list.fn;
  },
}));
vi.mock('@/features/donations/presentation/accounts-panel', () => ({
  AccountsPanel: ({
    accounts,
    canManage,
  }: {
    accounts: unknown[];
    canManage: boolean;
  }) => <div>{`Cuentas ${accounts.length} · editar=${canManage}`}</div>,
}));

import AdminCuentasPage from './page';

function params(sedeId?: string): { searchParams: Promise<{ sedeId?: string }> } {
  return { searchParams: Promise.resolve(sedeId ? { sedeId } : {}) };
}

describe('AdminCuentasPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
    state.scope = null;
    state.accounts = [];
    list.fn.mockImplementation(async () => state.accounts);
  });

  it('redirige a /login sin sesión', async () => {
    await expect(AdminCuentasPage(params())).rejects.toThrow('REDIRECT_LOGIN');
  });

  it('el superadmin elige sede y gestiona sus cuentas', async () => {
    state.user = superadmin;
    state.accounts = [makeAccount()];

    render(await AdminCuentasPage(params('sede-2')));

    expect(list.fn).toHaveBeenCalledWith('sede-2');
    expect(screen.getByText('Cuentas 1 · editar=true')).toBeVisible();
  });

  it('un ADMIN de sede usa su ámbito sin poder elegir otra', async () => {
    state.user = sedeAdmin;
    state.scope = 'sede-1';

    render(await AdminCuentasPage(params('sede-2')));

    expect(list.fn).toHaveBeenCalledWith('sede-1');
    expect(screen.getByText('Cuentas 0 · editar=true')).toBeVisible();
  });

  it('un VIEWER no puede gestionar', async () => {
    state.user = viewer;
    state.scope = 'sede-1';

    render(await AdminCuentasPage(params()));

    expect(screen.getByText('Cuentas 0 · editar=false')).toBeVisible();
  });
});
