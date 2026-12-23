import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import { makeAccount, makeRepository as makeAccountRepository } from '../../__tests__/fixtures';
import {
  makeDonationRepository,
} from '../../__tests__/donation-fixtures';
import { sedeFixture } from '@/features/site/__tests__/fixtures';

const state = vi.hoisted(() => ({
  site: null as {
    sede: typeof sedeFixture;
    churchName: string;
    contactEmail: string;
    phone: null;
  } | null,
  siteError: null as Error | null,
  recent: false,
  createError: null as Error | null,
  accounts: null as ReturnType<typeof makeAccountRepository> | null,
  donations: null as ReturnType<typeof makeDonationRepository> | null,
}));

const mocks = vi.hoisted(() => ({
  site: vi.fn(),
  recent: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/site/application/get-public-site', () => ({
  getPublicSiteForSede: mocks.site,
}));
vi.mock('@/features/setup/data/site-read-repository', () => ({
  getChurchBrand: vi.fn(async () => ({
    name: 'Iglesia Gracia',
    currency: 'USD',
    logoKey: null,
    contactEmail: 'hola@gracia.org',
  })),
}));
vi.mock('../../application/check-recent-donation', () => ({
  checkRecentDonation: mocks.recent,
}));
vi.mock('../../data/bank-account-repository', () => ({
  PrismaBankAccountRepository: class {
    list = (sedeId: string) => state.accounts!.repository.list(sedeId);
    listActive = (sedeId: string) => state.accounts!.repository.listActive(sedeId);
    findById = (id: string, sedeId: string) => state.accounts!.repository.findById(id, sedeId);
  },
}));
vi.mock('../../data/donation-repository', () => ({
  PrismaDonationRepository: class {
    list = (scope: string | null, status?: 'pending' | 'confirmed') =>
      state.donations!.repository.list(scope, status);
    findById = (id: string, scope: string | null) =>
      state.donations!.repository.findById(id, scope);
    create = (data: Parameters<ReturnType<typeof makeDonationRepository>['repository']['create']>[0]) => {
      if (state.createError) throw state.createError;
      return state.donations!.repository.create(data);
    };
    confirm = (
      id: string,
      scope: string | null,
      confirmedById: string,
      confirmedAt: Date,
    ) => state.donations!.repository.confirm(id, scope, confirmedById, confirmedAt);
  },
}));

import { submitDonationAction } from '../public-donation-actions';

const INITIAL = { status: 'idle', message: '' } as const;

function form(overrides: Record<string, string> = {}): FormData {
  const data = new FormData();
  const values = {
    sedeSlug: sedeFixture.slug,
    donorName: 'María Ruiz',
    amount: '25.50',
    note: 'Ofrenda dominical',
    bankAccountId: 'account-1',
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

function expectAdminLayoutRevalidated() {
  expect(revalidatePath).toHaveBeenCalledTimes(1);
  expect(revalidatePath).toHaveBeenCalledWith('/(admin)/admin', 'layout');
  expect(revalidatePath).not.toHaveBeenCalledWith('/(public)/web', 'layout');
}

describe('submitDonationAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.site = {
      sede: sedeFixture,
      churchName: 'Iglesia Gracia',
      contactEmail: 'hola@gracia.org',
      phone: null,
    };
    state.siteError = null;
    state.recent = false;
    state.createError = null;
    state.accounts = makeAccountRepository([
      makeAccount({ id: 'account-1', sedeId: sedeFixture.id, active: true }),
    ]);
    state.donations = makeDonationRepository([]);
    mocks.site.mockImplementation(async (slug: string) => {
      if (state.siteError) throw state.siteError;
      return state.site ? { ...state.site, requestedSlug: slug } : null;
    });
    mocks.recent.mockImplementation(async () => state.recent);
  });

  it('deriva la sede del slug, persiste la donación pendiente y revalida el admin', async () => {
    const result = await submitDonationAction(
      INITIAL,
      form({
        sedeSlug: 'slug-manipulado',
        sedeId: 'sede-otra',
        donorName: '  María Ruiz  ',
      }),
    );

    expect(result.status).toBe('success');
    expect(result.message).toMatch(/será confirmada por un administrador de la sede/);
    expect(result.message).not.toMatch(/pago realizado/i);
    expect(mocks.site).toHaveBeenCalledWith('slug-manipulado');
    expectAdminLayoutRevalidated();

    const stored = await state.donations!.repository.list(sedeFixture.id, 'pending');
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      sedeId: sedeFixture.id,
      donorName: 'María Ruiz',
      amount: 25.5,
      currency: 'USD',
      note: 'Ofrenda dominical',
      bankAccountId: 'account-1',
      status: 'pending',
    });
  });

  it('rechaza una cuenta ajena o inactiva manipulada sin persistir ni revalidar', async () => {
    const result = await submitDonationAction(
      INITIAL,
      form({ bankAccountId: 'account-otra-sede' }),
    );

    expect(result.status).toBe('error');
    expect(result.message).toMatch(/cuenta bancaria activa de esta sede/);
    expect(state.donations!.rows).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('rechaza montos inválidos y duplicados recientes antes de escribir', async () => {
    for (const amount of ['0', '-5', '1.234', 'abc']) {
      const result = await submitDonationAction(INITIAL, form({ amount }));
      expect(result.status).toBe('error');
      expect(state.donations!.rows).toHaveLength(0);
    }

    mocks.recent.mockResolvedValue(true);
    const duplicate = await submitDonationAction(INITIAL, form());
    expect(duplicate.status).toBe('error');
    expect(duplicate.message).toMatch(/menos de 5 minutos/);
    expect(state.donations!.rows).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('da error para un slug inexistente y no escribe', async () => {
    mocks.site.mockResolvedValue(null);

    const result = await submitDonationAction(INITIAL, form({ sedeSlug: 'no-existe' }));

    expect(result).toMatchObject({ status: 'error', message: /No se encontró esta sede/ });
    expect(state.donations!.rows).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un error del caso de uso no revalida ni muestra éxito', async () => {
    const originalFindById = state.accounts!.repository.findById;
    state.accounts!.repository.findById = async () => null;

    const invalid = await submitDonationAction(INITIAL, form());
    expect(invalid).toEqual({
      status: 'error',
      message: 'La cuenta bancaria debe pertenecer a esta sede.',
    });
    expect(state.donations!.rows).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();

    state.accounts!.repository.findById = originalFindById;
  });

  it('una excepción del repositorio devuelve error genérico sin revalidar ni mostrar éxito', async () => {
    state.createError = new Error('BD no disponible');

    const failed = await submitDonationAction(INITIAL, form());
    expect(failed).toEqual({
      status: 'error',
      message: 'No se pudo registrar la ofrenda. Inténtalo de nuevo.',
    });
    expect(failed.message).not.toMatch(/BD no disponible/);
    expect(state.donations!.rows).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
