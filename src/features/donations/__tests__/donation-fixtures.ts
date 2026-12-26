import type { ConfirmResult, DonationRepository } from '../data/donation-repository';
import type { Donation, DonationWriteData } from '../domain/donation';

export const NOW = new Date('2026-12-19T12:00:00.000Z');

export function makeDonation(overrides: Partial<Donation> = {}): Donation {
  return {
    id: 'donation-1',
    sedeId: 'sede-1',
    donorName: 'María Ruiz',
    amount: 25,
    currency: 'USD',
    note: 'Ofrenda dominical',
    bankAccountId: 'account-1',
    status: 'pending',
    declaredAt: NOW,
    confirmedById: null,
    confirmedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

export function makeDonationRepository(initial: Donation[] = []) {
  const rows: Donation[] = initial.map((row) => ({ ...row }));
  const repository: DonationRepository = {
    list: async (scope, status) =>
      rows.filter(
        (row) =>
          (scope === null || row.sedeId === scope) && (status === undefined || row.status === status),
      ),
    findById: async (id, scope) =>
      rows.find((row) => row.id === id && (scope === null || row.sedeId === scope)) ?? null,
    create: async (data: DonationWriteData) => {
      const donation: Donation = {
        ...data,
        id: `donation-${rows.length + 1}`,
        status: 'pending',
        declaredAt: NOW,
        confirmedById: null,
        confirmedAt: null,
        createdAt: NOW,
        updatedAt: NOW,
      };
      rows.push(donation);
      return { ...donation };
    },
    confirm: async (id, scope, confirmedById, confirmedAt): Promise<ConfirmResult> => {
      const donation = rows.find(
        (row) => row.id === id && (scope === null || row.sedeId === scope),
      );
      if (!donation) return { updated: false, donation: null };
      if (donation.status === 'confirmed') return { updated: false, donation: { ...donation } };
      donation.status = 'confirmed';
      donation.confirmedById = confirmedById;
      donation.confirmedAt = confirmedAt;
      return { updated: true, donation: { ...donation } };
    },
    deletePending: async (id, sedeId) => {
      const index = rows.findIndex(
        (row) => row.id === id && row.sedeId === sedeId && row.status === 'pending',
      );
      if (index < 0) return false;
      rows.splice(index, 1);
      return true;
    },
  };
  return { rows, repository };
}

export const donationInput = {
  donorName: '  Juan Pérez  ',
  amount: '12.50',
  note: 'Diezmo',
  sedeId: 'sede-1',
  bankAccountId: 'account-1',
};
