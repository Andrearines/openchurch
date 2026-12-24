import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';
import { makeAccount, makeRepository } from '../../__tests__/fixtures';
import type { BankAccount, BankAccountFields } from '../../domain/bank-account';

type Fixture = { rows: BankAccount[]; repository: ReturnType<typeof makeRepository>['repository'] };

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  userError: null as Error | null,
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
  },
}));

import {
  createAccountAction,
  setPrimaryAccountAction,
  toggleAccountActiveAction,
  updateAccountAction,
} from '../bank-account-actions';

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

function expectLayoutsRevalidated() {
  expect(revalidatePath).toHaveBeenCalledTimes(2);
  expect(revalidatePath).toHaveBeenNthCalledWith(1, '/(admin)/admin', 'layout');
  expect(revalidatePath).toHaveBeenNthCalledWith(2, '/(public)/web', 'layout');
}

describe('bank-account-actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.user = sedeAdmin;
    state.userError = null;
    state.bank = makeRepository([
      makeAccount({ id: 'account-1', sedeId: 'sede-1', isPrimary: false, active: true }),
    ]);
  });

  it('crea la cuenta persistida para el ADMIN y revalida admin y público', async () => {
    const result = await createAccountAction(INITIAL, form());

    expect(result).toEqual({ error: null, success: 'Cuenta guardada.' });
    expect(state.bank!.rows).toHaveLength(2);
    expect(state.bank!.rows[1]).toMatchObject({
      bankName: 'Banco Nuevo',
      accountType: 'corriente',
      accountNumber: '9876-5432-1098',
      holder: 'Iglesia Gracia',
      sedeId: 'sede-1',
    });
    expectLayoutsRevalidated();

    const listed = await state.bank!.repository.list('sede-1');
    expect(listed.map((account) => account.bankName)).toContain('Banco Nuevo');
  });

  it('edita, marca principal y desactiva con estado fresco y revalidación', async () => {
    const updated = await updateAccountAction(
      INITIAL,
      form({ accountId: 'account-1', bankName: 'Banco Editado' }),
    );
    expect(updated).toEqual({ error: null, success: 'Cuenta guardada.' });
    expect(state.bank!.rows[0].bankName).toBe('Banco Editado');
    expectLayoutsRevalidated();

    vi.clearAllMocks();
    const primary = await setPrimaryAccountAction(INITIAL, form());
    expect(primary).toEqual({ error: null, success: 'Cuenta guardada.' });
    expect(state.bank!.rows[0].isPrimary).toBe(true);
    expectLayoutsRevalidated();

    vi.clearAllMocks();
    const inactive = await toggleAccountActiveAction(INITIAL, form({ active: '' }));
    expect(inactive).toEqual({ error: null, success: 'Cuenta guardada.' });
    expect(state.bank!.rows[0].active).toBe(false);
    expectLayoutsRevalidated();
  });

  it('rechaza sede ajena o cuenta inexistente sin mutar ni revalidar', async () => {
    const forbidden = await createAccountAction(INITIAL, form({ sedeId: 'sede-2' }));
    expect(forbidden).toEqual({
      error: 'No tienes permiso para gestionar cuentas de esta sede.',
      success: null,
    });
    expect(state.bank!.rows).toHaveLength(1);
    expect(revalidatePath).not.toHaveBeenCalled();

    const missing = await updateAccountAction(INITIAL, form({ accountId: 'no-existe' }));
    expect(missing).toEqual({ error: 'No se encontró la cuenta.', success: null });
    expect(state.bank!.rows).toHaveLength(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un fallo inesperado devuelve error genérico sin revalidar ni mostrar éxito', async () => {
    state.userError = new Error('BD no disponible');

    await expect(createAccountAction(INITIAL, form())).resolves.toEqual({
      error: 'No se pudo guardar la cuenta. Inténtalo de nuevo.',
      success: null,
    });
    expect(state.bank!.rows).toHaveLength(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('el superadmin puede gestionar cualquier sede', async () => {
    state.user = superadmin;

    await expect(setPrimaryAccountAction(INITIAL, form())).resolves.toEqual({
      error: null,
      success: 'Cuenta guardada.',
    });
    expect(state.bank!.rows[0].isPrimary).toBe(true);
    expectLayoutsRevalidated();
  });
});
