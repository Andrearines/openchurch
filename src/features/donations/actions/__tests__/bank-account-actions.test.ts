import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  create: vi.fn(),
  update: vi.fn(),
  setPrimary: vi.fn(),
  setActive: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
}));
vi.mock('../../application/create-account', () => ({ createAccount: state.create }));
vi.mock('../../application/update-account', () => ({ updateAccount: state.update }));
vi.mock('../../application/set-primary-account', () => ({ setPrimaryAccount: state.setPrimary }));
vi.mock('../../application/deactivate-account', () => ({ deactivateAccount: state.setActive }));
vi.mock('../data/bank-account-repository', () => ({ PrismaBankAccountRepository: class {} }));

import { createAccountAction, setPrimaryAccountAction } from '../bank-account-actions';

const INITIAL = { error: null, success: null };

function form(): FormData {
  const data = new FormData();
  data.set('bankName', 'Banco Ejemplo');
  data.set('accountType', 'ahorros');
  data.set('accountNumber', '1234 5678');
  data.set('holder', 'Comunidad');
  data.set('sedeId', 'sede-1');
  data.set('accountId', 'account-1');
  data.set('active', 'on');
  return data;
}

describe('bank-account-actions', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = sedeAdmin;
    for (const fn of [state.create, state.update, state.setPrimary, state.setActive]) {
      fn.mockResolvedValue({ status: 'ok', account: {} });
    }
  });

  it('el ADMIN crea y revalida admin y ofrendar', async () => {
    await expect(createAccountAction(INITIAL, form())).resolves.toMatchObject({ error: null });
    expect(state.create).toHaveBeenCalledWith(
      sedeAdmin,
      expect.objectContaining({ sedeId: 'sede-1' }),
      expect.any(Object),
    );
    expect(revalidatePath).toHaveBeenCalledWith('/admin/cuentas');
    expect(revalidatePath).toHaveBeenCalledWith('/(public)/web/[sede]/ofrendar', 'page');
  });

  it('superadmin puede marcar principal; un rechazo del caso de uso se propaga', async () => {
    state.user = superadmin;
    await expect(setPrimaryAccountAction(INITIAL, form())).resolves.toMatchObject({ error: null });
    expect(state.setPrimary).toHaveBeenCalledWith(
      superadmin,
      'account-1',
      'sede-1',
      expect.any(Object),
    );

    state.setPrimary.mockResolvedValue({ status: 'forbidden', error: 'Sin permiso' });
    await expect(setPrimaryAccountAction(INITIAL, form())).resolves.toMatchObject({
      error: 'Sin permiso',
    });
  });
});
