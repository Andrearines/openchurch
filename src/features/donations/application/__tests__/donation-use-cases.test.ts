import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import { getChurchBrand } from '@/features/setup/data/site-read-repository';
import { makeAccount } from '../../__tests__/fixtures';
import { donationInput, makeDonation, makeDonationRepository, NOW } from '../../__tests__/donation-fixtures';
import { confirmDonation } from '../confirm-donation';
import { createDonation } from '../create-donation';
import { getDonationReports } from '../get-donation-reports';
import { listDonations } from '../list-donations';

vi.mock('@/features/setup/data/site-read-repository', () => ({ getChurchBrand: vi.fn() }));

describe('confirmDonation', () => {
  it('el ADMIN de la sede confirma fijando autor y fecha, sin reescribir la segunda vez', async () => {
    const scenario = makeDonationRepository([makeDonation()]);

    const first = await confirmDonation(sedeAdmin, 'donation-1', 'sede-1', scenario.repository, NOW);
    expect(first.status).toBe('ok');
    if (first.status !== 'ok') return;
    expect(first.donation.status).toBe('confirmed');
    expect(first.donation.confirmedById).toBe(sedeAdmin.id);
    expect(first.donation.confirmedAt).toEqual(NOW);
    expect(first.alreadyConfirmed).toBe(false);

    const second = await confirmDonation(sedeAdmin, 'donation-1', 'sede-1', scenario.repository, NOW);
    expect(second.status).toBe('ok');
    if (second.status === 'ok') {
      expect(second.alreadyConfirmed).toBe(true);
      expect(second.donation.confirmedAt).toEqual(NOW);
    }
  });

  it('rechaza otra sede, PASTOR/VIEWER y ámbito global sin escribir', async () => {
    for (const [user, scope] of [
      [sedeAdmin, 'sede-2'],
      [viewer, 'sede-1'],
      [sedeAdmin, null],
    ] as const) {
      const scenario = makeDonationRepository([makeDonation()]);
      await expect(
        confirmDonation(user, 'donation-1', scope, scenario.repository, NOW),
      ).resolves.toMatchObject({ status: 'forbidden' });
      expect(scenario.rows[0].status).toBe('pending');
    }
  });
});

describe('listDonations y reportes', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getChurchBrand).mockResolvedValue({
      name: 'Iglesia Gracia',
      contactEmail: 'hola@gracia.org',
      currency: 'COP',
      logoKey: null,
    });
  });

  it('lista solo el ámbito permitido', async () => {
    const repository = makeDonationRepository([
      makeDonation({ id: 'a', sedeId: 'sede-1' }),
      makeDonation({ id: 'b', sedeId: 'sede-2' }),
    ]).repository;

    await expect(listDonations(sedeAdmin, 'sede-1', undefined, repository)).resolves.toHaveLength(1);
    await expect(listDonations(viewer, 'sede-1', undefined, repository)).resolves.toHaveLength(1);
    await expect(listDonations(sedeAdmin, null, undefined, repository)).resolves.toBeNull();
    await expect(listDonations(superadmin, null, undefined, repository)).resolves.toHaveLength(2);
  });

  it('el agregado global es solo del superadmin y excluye pendientes', async () => {
    const repository = makeDonationRepository([
      makeDonation({ id: 'a', sedeId: 'sede-1', status: 'confirmed', amount: 10 }),
      makeDonation({ id: 'b', sedeId: 'sede-2', status: 'confirmed', amount: 20 }),
      makeDonation({ id: 'c', sedeId: 'sede-1', status: 'pending', amount: 999 }),
    ]).repository;

    expect(await getDonationReports(sedeAdmin, null, repository)).toBeNull();
    const view = await getDonationReports(superadmin, null, repository);
    expect(view).toMatchObject({ currency: 'COP', global: true });
    expect(view?.report.confirmedCount).toBe(2);
    expect(view?.report.totalAmount).toBe(30);
    expect(view?.report.bySede).toHaveLength(2);
  });

  it('el reporte por sede usa solo las confirmadas de esa sede', async () => {
    const repository = makeDonationRepository([
      makeDonation({ sedeId: 'sede-1', status: 'confirmed', amount: 10 }),
      makeDonation({ id: 'b', sedeId: 'sede-2', status: 'confirmed', amount: 20 }),
    ]).repository;

    const view = await getDonationReports(sedeAdmin, 'sede-1', repository);
    expect(view?.report.totalAmount).toBe(10);
    expect(view?.report.bySede).toEqual([{ sedeId: 'sede-1', count: 1, total: 10 }]);
  });
});

describe('createDonation (sin formulario público)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getChurchBrand).mockResolvedValue({
      name: 'Iglesia Gracia',
      contactEmail: 'hola@gracia.org',
      currency: 'USD',
      logoKey: null,
    });
  });

  it('crea pendiente con la moneda real y cuenta de la misma sede', async () => {
    const donations = makeDonationRepository();
    const accounts = {
      findById: vi.fn(async () => makeAccount({ sedeId: 'sede-1' })),
      list: vi.fn(),
      listActive: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      setPrimary: vi.fn(),
      setActive: vi.fn(),
      deleteEligible: vi.fn(),
    };

    const result = await createDonation(donationInput, { donations: donations.repository, accounts });
    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.donation).toMatchObject({
      status: 'pending',
      currency: 'USD',
      donorName: 'Juan Pérez',
      amount: 12.5,
    });
  });

  it('rechaza una cuenta de otra sede', async () => {
    const donations = makeDonationRepository();
    const accounts = {
      findById: vi.fn(async () => null),
      list: vi.fn(),
      listActive: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      setPrimary: vi.fn(),
      setActive: vi.fn(),
      deleteEligible: vi.fn(),
    };

    await expect(
      createDonation(donationInput, { donations: donations.repository, accounts }),
    ).resolves.toMatchObject({ status: 'invalid', error: /misma sede/ });
    expect(donations.rows).toHaveLength(0);
  });
});
