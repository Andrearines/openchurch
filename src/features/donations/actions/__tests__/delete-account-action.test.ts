import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import { makeAccount, makeRepository } from '../../__tests__/fixtures';
import type { BankAccount, BankAccountFields } from '../../domain/bank-account';

type Fixture = {
  rows: BankAccount[];
  donations: Record<string, number>;
  repository: ReturnType<typeof makeRepository>['repository'];
};

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  userError: null as unknown,
  bank: null as Fixture | null,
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
vi.mock('../../data/bank-account-repository', () => ({
  PrismaBankAccountRepository: class {
    list = (sedeId: string) => state.bank!.repository.list(sedeId);
    listActive = (sedeId: string) => state.bank!.repository.listActive(sedeId);
    findById = (id: string, sedeId: string) => state.bank!.repository.findById(id, sedeId);
    create = (data: BankAccountFields) => state.bank!.repository.create(data);
    update = (id: string, data: BankAccountFields, sedeId: string) =>
      state.bank!.repository.update(id, data, sedeId);
    setPrimary = (id: string, sedeId: string) => state.bank!.repository.setPrimary(id, sedeId);
    setActive = (id: string, active: boolean, sedeId: string) =>
      state.bank!.repository.setActive(id, active, sedeId);
    deleteEligible = (id: string, sedeId: string) =>
      state.bank!.repository.deleteEligible(id, sedeId);
  },
}));

import { deleteAccountAction } from '../bank-account-actions';
import { INITIAL_ACCOUNT_DELETE_STATE } from '../donation-action-states';

function form(overrides: Record<string, string> = {}): FormData {
  const data = new FormData();
  const values = {
    accountId: 'account-1',
    sedeId: 'sede-1',
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

function redirectError(url: string): Error & { digest: string } {
  return Object.assign(new Error(`NEXT_REDIRECT ${url}`), {
    digest: `NEXT_REDIRECT;replace;${url};303;`,
  });
}

function expectLayoutsRevalidated() {
  expect(revalidatePath).toHaveBeenCalledTimes(2);
  expect(revalidatePath).toHaveBeenNthCalledWith(1, '/(admin)/admin', 'layout');
  expect(revalidatePath).toHaveBeenNthCalledWith(2, '/(public)/web', 'layout');
}

describe('deleteAccountAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.user = sedeAdmin;
    state.userError = null;
    state.bank = makeRepository([makeAccount()]);
  });

  it('elimina una cuenta no referenciada de la sede y revalida admin y público', async () => {
    const result = await deleteAccountAction(INITIAL_ACCOUNT_DELETE_STATE, form());

    expect(result).toEqual({ error: null, success: 'Cuenta eliminada.' });
    expect(state.bank!.rows).toHaveLength(0);
    expectLayoutsRevalidated();
  });

  it('al eliminar la principal sin referencias promueve otra cuenta en la transacción', async () => {
    state.bank = makeRepository([
      makeAccount({ id: 'account-1', isPrimary: true }),
      makeAccount({ id: 'account-2', isPrimary: false }),
    ]);

    await expect(
      deleteAccountAction(INITIAL_ACCOUNT_DELETE_STATE, form({ accountId: 'account-1' })),
    ).resolves.toEqual({ error: null, success: 'Cuenta eliminada.' });

    expect(state.bank!.rows.map((row) => row.id)).toEqual(['account-2']);
    expect(state.bank!.rows[0].isPrimary).toBe(true);
    expectLayoutsRevalidated();
  });

  it('una cuenta con donaciones devuelve conflicto con alternativa Desactivar sin revalidar', async () => {
    state.bank = makeRepository([makeAccount()], { 'account-1': 1 });

    const result = await deleteAccountAction(INITIAL_ACCOUNT_DELETE_STATE, form());

    expect(result.success).toBeNull();
    expect(result.error).toMatch(/Desactivar/);
    expect(state.bank!.rows).toHaveLength(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('rechaza sede ajena, sin permiso o cuenta inexistente sin borrar ni revalidar', async () => {
    state.user = viewer;
    await expect(deleteAccountAction(INITIAL_ACCOUNT_DELETE_STATE, form())).resolves.toMatchObject({
      error: /No tienes permiso/,
      success: null,
    });
    expect(state.bank!.rows).toHaveLength(1);
    expect(revalidatePath).not.toHaveBeenCalled();

    state.user = sedeAdmin;
    await expect(
      deleteAccountAction(INITIAL_ACCOUNT_DELETE_STATE, form({ sedeId: 'sede-2' })),
    ).resolves.toMatchObject({ error: /No tienes permiso/, success: null });
    expect(state.bank!.rows).toHaveLength(1);
    expect(revalidatePath).not.toHaveBeenCalled();

    await expect(
      deleteAccountAction(
        INITIAL_ACCOUNT_DELETE_STATE,
        form({ accountId: 'no-existe' }),
      ),
    ).resolves.toEqual({ error: 'No se encontró la cuenta.', success: null });
    expect(state.bank!.rows).toHaveLength(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('el superadmin puede eliminar cuentas de cualquier sede', async () => {
    state.user = superadmin;
    state.bank = makeRepository([makeAccount({ id: 'account-1', sedeId: 'sede-2' })]);

    await expect(
      deleteAccountAction(INITIAL_ACCOUNT_DELETE_STATE, form({ sedeId: 'sede-2' })),
    ).resolves.toEqual({ error: null, success: 'Cuenta eliminada.' });
    expect(state.bank!.rows).toHaveLength(0);
    expectLayoutsRevalidated();
  });

  it('un fallo de repositorio o de sesión devuelve error genérico sin secretos ni revalidar', async () => {
    state.bank!.repository.deleteEligible = async () => {
      throw new Error('DATABASE_URL=postgres://user:clave@host/db');
    };
    const failed = await deleteAccountAction(INITIAL_ACCOUNT_DELETE_STATE, form());
    expect(failed).toEqual({
      error: 'No se pudo eliminar la cuenta. Inténtalo de nuevo.',
      success: null,
    });
    expect(failed.error).not.toMatch(/DATABASE_URL|clave/);
    expect(state.bank!.rows).toHaveLength(1);
    expect(revalidatePath).not.toHaveBeenCalled();

    state.userError = new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');
    const sessionFailed = await deleteAccountAction(INITIAL_ACCOUNT_DELETE_STATE, form());
    expect(sessionFailed).toEqual({
      error: 'No se pudo eliminar la cuenta. Inténtalo de nuevo.',
      success: null,
    });
    expect(sessionFailed.error).not.toMatch(/RUSTFS|secreto/);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('propaga NEXT_REDIRECT sin convertirlo en error ni revalidar', async () => {
    const redirectSignal = redirectError('/admin/panel');
    state.userError = redirectSignal;

    await expect(
      deleteAccountAction(INITIAL_ACCOUNT_DELETE_STATE, form()),
    ).rejects.toBe(redirectSignal);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(state.bank!.rows).toHaveLength(1);
  });
});
