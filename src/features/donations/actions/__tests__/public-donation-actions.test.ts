import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { makeAccount } from '../../__tests__/fixtures';
import { sedeFixture } from '@/features/site/__tests__/fixtures';

const mocks = vi.hoisted(() => ({
  site: vi.fn(),
  accounts: vi.fn(),
  recent: vi.fn(),
  create: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/auth/application/get-current-user', () => ({ getCurrentUser: vi.fn() }));
vi.mock('@/features/site/application/get-public-site', () => ({
  getPublicSiteForSede: mocks.site,
}));
vi.mock('../../application/get-active-accounts', () => ({ getActiveAccounts: mocks.accounts }));
vi.mock('../../application/check-recent-donation', () => ({ checkRecentDonation: mocks.recent }));
vi.mock('../../application/create-donation', () => ({ createDonation: mocks.create }));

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

describe('submitDonationAction', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.site.mockResolvedValue({
      sede: sedeFixture,
      churchName: 'Iglesia Gracia',
      contactEmail: 'hola@gracia.org',
      phone: null,
    });
    mocks.accounts.mockResolvedValue([makeAccount({ id: 'account-1', sedeId: sedeFixture.id })]);
    mocks.recent.mockResolvedValue(false);
    mocks.create.mockResolvedValue({
      status: 'ok',
      donation: { id: 'donation-1', status: 'pending' },
    });
  });

  it('deriva la sede del slug en servidor y crea la donación pendiente sin sesión', async () => {
    const result = await submitDonationAction(
      INITIAL,
      form({ sedeSlug: 'slug-manipulado', donorName: '  María Ruiz  ' }),
    );

    expect(result.status).toBe('success');
    expect(result.message).toMatch(/será confirmada por un administrador de la sede/);
    expect(result.message).not.toMatch(/pago realizado/i);
    expect(mocks.site).toHaveBeenCalledWith('slug-manipulado');
    expect(mocks.accounts).toHaveBeenCalledWith(sedeFixture.id);
    expect(mocks.create).toHaveBeenCalledWith({
      donorName: '  María Ruiz  ',
      amount: '25.50',
      note: 'Ofrenda dominical',
      sedeId: sedeFixture.id,
      bankAccountId: 'account-1',
    });
    expect(getCurrentUser).not.toHaveBeenCalled();
    expect(revalidatePath).toHaveBeenCalledWith('/admin/donaciones');
  });

  it('rechaza una cuenta ajena o inactiva manipulada en el formulario', async () => {
    const result = await submitDonationAction(INITIAL, form({ bankAccountId: 'account-otra-sede' }));

    expect(result.status).toBe('error');
    expect(result.message).toMatch(/cuenta bancaria activa de esta sede/);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('rechaza montos inválidos antes de escribir', async () => {
    for (const amount of ['0', '-5', '1.234', 'abc']) {
      vi.clearAllMocks();
      mocks.site.mockResolvedValue({ sede: sedeFixture });
      mocks.accounts.mockResolvedValue([makeAccount()]);
      mocks.recent.mockResolvedValue(false);

      const result = await submitDonationAction(INITIAL, form({ amount }));
      expect(result.status).toBe('error');
      expect(mocks.create).not.toHaveBeenCalled();
    }
  });

  it('rechaza un duplicado idéntico dentro de 5 minutos', async () => {
    mocks.recent.mockResolvedValue(true);

    const result = await submitDonationAction(INITIAL, form());

    expect(result.status).toBe('error');
    expect(result.message).toMatch(/menos de 5 minutos/);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('da error para un slug inexistente', async () => {
    mocks.site.mockResolvedValue(null);

    const result = await submitDonationAction(INITIAL, form({ sedeSlug: 'no-existe' }));

    expect(result).toMatchObject({ status: 'error', message: /No se encontró esta sede/ });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('propaga un error de creación sin revalidar', async () => {
    mocks.create.mockResolvedValue({ status: 'invalid', error: 'No se pudo registrar.' });

    const result = await submitDonationAction(INITIAL, form());

    expect(result).toMatchObject({ status: 'error', message: 'No se pudo registrar.' });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
