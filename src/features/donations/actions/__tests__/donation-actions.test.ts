import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';
import { makeDonation, makeDonationRepository } from '../../__tests__/donation-fixtures';

type Fixture = {
  rows: ReturnType<typeof makeDonation>[];
  repository: ReturnType<typeof makeDonationRepository>['repository'];
};

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  scope: null as string | null,
  userError: null as Error | null,
  scopeError: null as Error | null,
  repoError: null as Error | null,
  donations: null as Fixture | null,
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
vi.mock('@/features/shell/application/scope-resolver', () => ({
  resolveScopeFromRequest: vi.fn(async () => {
    if (state.scopeError) throw state.scopeError;
    return {
      scope:
        state.scope === null
          ? { kind: 'global' }
          : { kind: 'sede', slug: 'sede-a', sedeId: state.scope, name: 'Sede A' },
      allowed: [],
      error: null,
    };
  }),
}));
vi.mock('../../data/donation-repository', () => ({
  PrismaDonationRepository: class {
    list = (scope: string | null, status?: 'pending' | 'confirmed') =>
      state.donations!.repository.list(scope, status);
    findById = (id: string, scope: string | null) => state.donations!.repository.findById(id, scope);
    create = (data: Parameters<Fixture['repository']['create']>[0]) => {
      if (state.repoError) throw state.repoError;
      return state.donations!.repository.create(data);
    };
    confirm = (
      id: string,
      scope: string | null,
      confirmedById: string,
      confirmedAt: Date,
    ) => {
      if (state.repoError) throw state.repoError;
      return state.donations!.repository.confirm(id, scope, confirmedById, confirmedAt);
    };
  },
}));

import { confirmDonationAction } from '../donation-actions';

const INITIAL = { error: null, success: null };

function form(): FormData {
  const data = new FormData();
  data.set('donationId', 'donation-1');
  return data;
}

function expectAdminLayoutRevalidated() {
  expect(revalidatePath).toHaveBeenCalledTimes(1);
  expect(revalidatePath).toHaveBeenCalledWith('/(admin)/admin', 'layout');
  expect(revalidatePath).not.toHaveBeenCalledWith('/(public)/web', 'layout');
}

describe('confirmDonationAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.user = sedeAdmin;
    state.scope = 'sede-1';
    state.userError = null;
    state.scopeError = null;
    state.repoError = null;
    state.donations = makeDonationRepository([
      makeDonation({ id: 'donation-1', sedeId: 'sede-1', status: 'pending' }),
    ]);
  });

  it('confirma en el ámbito resuelto, persiste el estado y revalida solo el admin', async () => {
    const result = await confirmDonationAction(INITIAL, form());

    expect(result).toEqual({ error: null, success: 'Donación confirmada.' });
    expect(state.donations!.rows[0]).toMatchObject({
      status: 'confirmed',
      confirmedById: sedeAdmin.id,
      confirmedAt: expect.any(Date),
    });
    expectAdminLayoutRevalidated();

    const confirmed = await state.donations!.repository.list('sede-1', 'confirmed');
    expect(confirmed).toHaveLength(1);
  });

  it('el superadmin global confirma y la doble confirmación informa sin cambiar autor ni fecha', async () => {
    state.user = superadmin;
    state.scope = null;

    await expect(confirmDonationAction(INITIAL, form())).resolves.toEqual({
      error: null,
      success: 'Donación confirmada.',
    });
    expect(state.donations!.rows[0].confirmedById).toBe(superadmin.id);
    expectAdminLayoutRevalidated();

    vi.clearAllMocks();
    const firstDate = state.donations!.rows[0].confirmedAt;
    await expect(confirmDonationAction(INITIAL, form())).resolves.toMatchObject({
      error: null,
      success: /ya estaba confirmada/,
    });
    expect(state.donations!.rows[0].confirmedAt).toEqual(firstDate);
    expectAdminLayoutRevalidated();
  });

  it('propaga forbidden y notfound sin mutar ni revalidar ni mostrar éxito', async () => {
    state.scope = 'sede-2';
    await expect(confirmDonationAction(INITIAL, form())).resolves.toEqual({
      error: 'No tienes permiso para confirmar donaciones en este ámbito.',
      success: null,
    });
    expect(state.donations!.rows[0].status).toBe('pending');
    expect(revalidatePath).not.toHaveBeenCalled();

    state.scope = 'sede-1';
    const missing = new FormData();
    missing.set('donationId', 'no-existe');
    await expect(confirmDonationAction(INITIAL, missing)).resolves.toEqual({
      error: 'No se encontró la donación.',
      success: null,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un fallo inesperado de repositorio o de ámbito no revalida ni muestra éxito', async () => {
    state.repoError = new Error('BD no disponible');
    await expect(confirmDonationAction(INITIAL, form())).resolves.toEqual({
      error: 'No se pudo confirmar la donación. Inténtalo de nuevo.',
      success: null,
    });
    expect(state.donations!.rows[0].status).toBe('pending');
    expect(revalidatePath).not.toHaveBeenCalled();

    state.repoError = null;
    state.scopeError = new Error('cookie corrupta');
    await expect(confirmDonationAction(INITIAL, form())).resolves.toEqual({
      error: 'No se pudo confirmar la donación. Inténtalo de nuevo.',
      success: null,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
