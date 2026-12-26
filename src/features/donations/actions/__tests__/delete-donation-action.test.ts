import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import { makeDonation, makeDonationRepository } from '../../__tests__/donation-fixtures';
import type { Donation } from '../../domain/donation';

type Fixture = {
  rows: Donation[];
  repository: ReturnType<typeof makeDonationRepository>['repository'];
};

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  scope: null as string | null,
  userError: null as unknown,
  scopeError: null as unknown,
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
    findById = (id: string, scope: string | null) =>
      state.donations!.repository.findById(id, scope);
    create = (data: Parameters<Fixture['repository']['create']>[0]) =>
      state.donations!.repository.create(data);
    confirm = (
      id: string,
      scope: string | null,
      confirmedById: string,
      confirmedAt: Date,
    ) => state.donations!.repository.confirm(id, scope, confirmedById, confirmedAt);
    deletePending = (id: string, sedeId: string) =>
      state.donations!.repository.deletePending(id, sedeId);
  },
}));

import { deleteDonationAction } from '../donation-actions';
import { INITIAL_DONATION_DELETE_STATE } from '../donation-action-states';

function form(donationId = 'pending-1'): FormData {
  const data = new FormData();
  data.set('donationId', donationId);
  return data;
}

function redirectError(url: string): Error & { digest: string } {
  return Object.assign(new Error(`NEXT_REDIRECT ${url}`), {
    digest: `NEXT_REDIRECT;replace;${url};303;`,
  });
}

function expectAdminLayoutRevalidated() {
  expect(revalidatePath).toHaveBeenCalledTimes(1);
  expect(revalidatePath).toHaveBeenCalledWith('/(admin)/admin', 'layout');
  expect(revalidatePath).not.toHaveBeenCalledWith('/(public)/web', 'layout');
}

describe('deleteDonationAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.user = sedeAdmin;
    state.scope = 'sede-1';
    state.userError = null;
    state.scopeError = null;
    state.donations = makeDonationRepository([
      makeDonation({ id: 'pending-1', sedeId: 'sede-1', status: 'pending', amount: 25 }),
      makeDonation({ id: 'confirmed-1', sedeId: 'sede-1', status: 'confirmed', amount: 80 }),
      makeDonation({ id: 'pending-2', sedeId: 'sede-2', status: 'pending', amount: 15 }),
    ]);
  });

  it('elimina una ofrenda pendiente de la sede, conserva las confirmadas y revalida solo admin', async () => {
    const result = await deleteDonationAction(INITIAL_DONATION_DELETE_STATE, form());

    expect(result).toEqual({ error: null, success: 'Ofrenda eliminada.' });
    expect(state.donations!.rows.map((row) => row.id)).toEqual(['confirmed-1', 'pending-2']);
    expect(state.donations!.rows.find((row) => row.id === 'confirmed-1')?.amount).toBe(80);
    expectAdminLayoutRevalidated();
  });

  it('una ofrenda confirmada devuelve conflicto sin borrar ni revalidar', async () => {
    const result = await deleteDonationAction(
      INITIAL_DONATION_DELETE_STATE,
      form('confirmed-1'),
    );

    expect(result.success).toBeNull();
    expect(result.error).toMatch(/confirmadas/i);
    expect(result.error).toMatch(/reportes/i);
    expect(state.donations!.rows.map((row) => row.id)).toContain('confirmed-1');
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('rechaza permisos insuficientes, sede ajena o donación inexistente sin mutar ni revalidar', async () => {
    state.user = viewer;
    await expect(
      deleteDonationAction(INITIAL_DONATION_DELETE_STATE, form()),
    ).resolves.toMatchObject({ error: /No tienes permiso/, success: null });
    expect(state.donations!.rows).toHaveLength(3);
    expect(revalidatePath).not.toHaveBeenCalled();

    state.user = sedeAdmin;
    state.scope = 'sede-2';
    await expect(
      deleteDonationAction(INITIAL_DONATION_DELETE_STATE, form()),
    ).resolves.toMatchObject({ error: /No tienes permiso/, success: null });
    expect(state.donations!.rows).toHaveLength(3);
    expect(revalidatePath).not.toHaveBeenCalled();

    state.scope = 'sede-1';
    await expect(
      deleteDonationAction(INITIAL_DONATION_DELETE_STATE, form('pending-2')),
    ).resolves.toEqual({ error: 'No se encontró la donación.', success: null });
    expect(state.donations!.rows).toHaveLength(3);
    expect(revalidatePath).not.toHaveBeenCalled();

    await expect(
      deleteDonationAction(INITIAL_DONATION_DELETE_STATE, form('no-existe')),
    ).resolves.toEqual({ error: 'No se encontró la donación.', success: null });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('el superadmin global elimina una pendiente de cualquier sede y revalida admin', async () => {
    state.user = superadmin;
    state.scope = null;

    await expect(
      deleteDonationAction(INITIAL_DONATION_DELETE_STATE, form('pending-2')),
    ).resolves.toEqual({ error: null, success: 'Ofrenda eliminada.' });
    expect(state.donations!.rows.map((row) => row.id)).toEqual(['pending-1', 'confirmed-1']);
    expectAdminLayoutRevalidated();
  });

  it('un fallo de borrado, sesión o ámbito devuelve error genérico sin secretos ni revalidar', async () => {
    state.donations!.repository.deletePending = async () => {
      throw new Error('DATABASE_URL=postgres://user:clave@host/db');
    };
    const failed = await deleteDonationAction(INITIAL_DONATION_DELETE_STATE, form());
    expect(failed).toEqual({
      error: 'No se pudo eliminar la ofrenda. Inténtalo de nuevo.',
      success: null,
    });
    expect(failed.error).not.toMatch(/DATABASE_URL|clave/);
    expect(state.donations!.rows.map((row) => row.id)).toContain('pending-1');
    expect(revalidatePath).not.toHaveBeenCalled();

    state.userError = new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');
    const sessionFailed = await deleteDonationAction(INITIAL_DONATION_DELETE_STATE, form());
    expect(sessionFailed.error).toBe('No se pudo eliminar la ofrenda. Inténtalo de nuevo.');
    expect(revalidatePath).not.toHaveBeenCalled();

    state.userError = null;
    state.scopeError = new Error('cookie corrupta');
    const scopeFailed = await deleteDonationAction(INITIAL_DONATION_DELETE_STATE, form());
    expect(scopeFailed.error).toBe('No se pudo eliminar la ofrenda. Inténtalo de nuevo.');
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('propaga NEXT_REDIRECT sin convertirlo en error ni revalidar', async () => {
    const redirectSignal = redirectError('/login');
    state.userError = redirectSignal;

    await expect(
      deleteDonationAction(INITIAL_DONATION_DELETE_STATE, form()),
    ).rejects.toBe(redirectSignal);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(state.donations!.rows).toHaveLength(3);
  });
});
