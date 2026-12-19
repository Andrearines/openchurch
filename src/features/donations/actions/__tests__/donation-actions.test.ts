import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  scope: null as string | null,
  confirm: vi.fn(),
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
    scope:
      state.scope === null
        ? { kind: 'global' }
        : { kind: 'sede', slug: 'sede-a', sedeId: state.scope, name: 'Sede A' },
    allowed: [],
    error: null,
  })),
}));
vi.mock('../../application/confirm-donation', () => ({ confirmDonation: state.confirm }));

import { confirmDonationAction } from '../donation-actions';

const INITIAL = { error: null, success: null };

function form(): FormData {
  const data = new FormData();
  data.set('donationId', 'donation-1');
  return data;
}

describe('confirmDonationAction', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = sedeAdmin;
    state.scope = 'sede-1';
    state.confirm.mockResolvedValue({
      status: 'ok',
      donation: {},
      alreadyConfirmed: false,
    });
  });

  it('confirma en el ámbito resuelto y revalida', async () => {
    await expect(confirmDonationAction(INITIAL, form())).resolves.toMatchObject({
      success: 'Donación confirmada.',
    });
    expect(state.confirm).toHaveBeenCalledWith(sedeAdmin, 'donation-1', 'sede-1');
    expect(revalidatePath).toHaveBeenCalledWith('/admin/donaciones');
  });

  it('superadmin global y doble confirmación dan mensaje distinto', async () => {
    state.user = superadmin;
    state.scope = null;
    state.confirm.mockResolvedValue({ status: 'ok', donation: {}, alreadyConfirmed: true });

    await expect(confirmDonationAction(INITIAL, form())).resolves.toMatchObject({
      success: /ya estaba confirmada/,
    });
    expect(state.confirm).toHaveBeenCalledWith(superadmin, 'donation-1', null);
  });

  it('propaga Forbidden sin revalidar', async () => {
    state.confirm.mockResolvedValue({ status: 'forbidden', error: 'Sin permiso' });

    await expect(confirmDonationAction(INITIAL, form())).resolves.toMatchObject({
      error: 'Sin permiso',
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
