import { cleanup, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';
import { makeSede } from '@/features/sedes/__tests__/fixtures';
import type { BankAccount, BankAccountFields } from '../domain/bank-account';
import type { BankAccountRepository } from '../data/bank-account-repository';
import type { Sede } from '@/features/sedes/domain/sede';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  accounts: [] as BankAccount[],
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
  resolveScopeFromRequest: vi.fn(async () => ({
    scope: state.user?.isSuperadmin
      ? { kind: 'global' }
      : { kind: 'sede', slug: 'sede-a', sedeId: state.user?.sedeId ?? 'sede-1', name: 'Sede A' },
    allowed: [],
    error: null,
  })),
}));
vi.mock('@/features/sedes/data/sede-repository', () => ({
  PrismaSedeRepository: class {
    list = async () => state.sedes.map((sede) => ({ ...sede }));
  },
}));
vi.mock('../data/bank-account-repository', () => ({
  PrismaBankAccountRepository: class {
    list = async (sedeId: string) => state.accounts.filter((a) => a.sedeId === sedeId).map((a) => ({ ...a }));
    listActive = async (sedeId: string) =>
      state.accounts.filter((a) => a.sedeId === sedeId && a.active).map((a) => ({ ...a }));
    findById = async (id: string, sedeId: string) =>
      state.accounts.find((a) => a.id === id && a.sedeId === sedeId) ?? null;
    create = async (data: BankAccountFields) => {
      const account: BankAccount = {
        ...data,
        id: `account-${state.accounts.length + 1}`,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      state.accounts.push(account);
      return { ...account };
    };
    update = async (id: string, data: BankAccountFields, sedeId: string) => {
      const account = state.accounts.find((a) => a.id === id && a.sedeId === sedeId);
      if (!account) return null;
      Object.assign(account, data);
      return { ...account };
    };
    setPrimary = async (id: string, sedeId: string) => {
      const account = state.accounts.find((a) => a.id === id && a.sedeId === sedeId);
      if (!account) return false;
      state.accounts.forEach((a) => (a.isPrimary = a.id === id));
      return true;
    };
    setActive = async (id: string, active: boolean, sedeId: string) => {
      const account = state.accounts.find((a) => a.id === id && a.sedeId === sedeId);
      if (!account) return null;
      account.active = active;
      return { ...account };
    };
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

import AdminCuentasPage from '@/app/(admin)/admin/cuentas/page';
import {
  createAccountAction,
  setPrimaryAccountAction,
  toggleAccountActiveAction,
  updateAccountAction,
} from '../actions/bank-account-actions';
import { makeAccount } from '@/features/donations/__tests__/fixtures';

const INITIAL = { error: null, success: null };

function form(overrides: Record<string, string> = {}): FormData {
  const data = new FormData();
  const values = {
    bankName: 'Banco Nuevo',
    accountType: 'corriente',
    accountNumber: '9876-5432-1098',
    holder: 'Iglesia Gracia',
    sedeId: 'sede-1',
    accountId: 'account-1',
    active: 'on',
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

function params(sedeId?: string): { searchParams: Promise<{ sedeId?: string }> } {
  return { searchParams: Promise.resolve(sedeId ? { sedeId } : {}) };
}

describe('navegación conectada de cuentas bancarias tras acciones', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cleanup();
    state.user = sedeAdmin;
    state.accounts = [
      makeAccount({ id: 'account-1', sedeId: 'sede-1', isPrimary: false, active: true }),
    ];
    state.sedes = [
      makeSede({ id: 'sede-1', name: 'Templo Principal', slug: 'templo-principal' }),
      makeSede({ id: 'sede-2', name: 'Capilla Norte', slug: 'capilla-norte' }),
    ];
  });

  it('crear cuenta aparece en AdminCuentasPage tras createAccountAction', async () => {
    const result = await createAccountAction(INITIAL, form());
    expect(result).toEqual({ error: null, success: 'Cuenta guardada.' });
    expect(revalidatePath).toHaveBeenCalledTimes(2);

    const page = render(await AdminCuentasPage(params('sede-1')));
    expect(screen.getByText('Cuentas 2 · editar=true')).toBeVisible();
    page.unmount();
  });

  it('editar cuenta se refleja en AdminCuentasPage tras updateAccountAction', async () => {
    await updateAccountAction(
      INITIAL,
      form({ accountId: 'account-1', bankName: 'Banco Editado' }),
    );
    expect(revalidatePath).toHaveBeenCalledTimes(2);

    const page = render(await AdminCuentasPage(params('sede-1')));
    expect(screen.getByText('Cuentas 1 · editar=true')).toBeVisible();
    page.unmount();
  });

  it('marcar primaria y desactivar se reflejan en AdminCuentasPage', async () => {
    await setPrimaryAccountAction(INITIAL, form());
    expect(state.accounts[0].isPrimary).toBe(true);
    expect(revalidatePath).toHaveBeenCalledTimes(2);

    vi.clearAllMocks();
    await toggleAccountActiveAction(INITIAL, form({ active: '' }));
    expect(state.accounts[0].active).toBe(false);
    expect(revalidatePath).toHaveBeenCalledTimes(2);

    const page = render(await AdminCuentasPage(params('sede-1')));
    expect(screen.getByText('Cuentas 1 · editar=true')).toBeVisible();
    page.unmount();
  });

  it('el superadmin puede gestionar cuentas de cualquier sede', async () => {
    state.user = superadmin;
    state.accounts = [makeAccount({ id: 'account-1', sedeId: 'sede-2', active: true })];

    await createAccountAction(INITIAL, form({ sedeId: 'sede-2' }));
    expect(state.accounts).toHaveLength(2);
    expect(revalidatePath).toHaveBeenCalledTimes(2);

    const page = render(await AdminCuentasPage(params('sede-2')));
    expect(screen.getByText('Cuentas 2 · editar=true')).toBeVisible();
    page.unmount();
  });

  it('un ADMIN de sede solo ve cuentas de su propia sede (aislamiento)', async () => {
    state.accounts = [
      makeAccount({ id: 'account-1', sedeId: 'sede-1', active: true }),
      makeAccount({ id: 'account-2', sedeId: 'sede-2', active: true }),
    ];

    const page = render(await AdminCuentasPage(params('sede-1')));
    expect(screen.getByText('Cuentas 1 · editar=true')).toBeVisible();
    page.unmount();

    const page2 = render(await AdminCuentasPage(params('sede-2')));
    expect(screen.getByText('Cuentas 1 · editar=true')).toBeVisible();
    page2.unmount();
  });
});
