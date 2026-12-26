import type { BankAccountRepository } from '../data/bank-account-repository';
import type { BankAccount, BankAccountFields } from '../domain/bank-account';

export const NOW = new Date('2026-12-19T12:00:00.000Z');

export function makeAccount(overrides: Partial<BankAccount> = {}): BankAccount {
  return {
    id: 'account-1',
    bankName: 'Banco Ejemplo',
    accountType: 'ahorros',
    accountNumber: '1234 5678 9012',
    holder: 'Comunidad Gracia',
    isPrimary: false,
    active: true,
    sedeId: 'sede-1',
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

export function makeRepository(
  initial: BankAccount[] = [],
  donationCounts: Record<string, number> = {},
) {
  const rows: BankAccount[] = initial.map((row) => ({ ...row }));
  const donations: Record<string, number> = { ...donationCounts };
  const repository: BankAccountRepository = {
    list: async (sedeId) => rows.filter((row) => row.sedeId === sedeId),
    listActive: async (sedeId) =>
      rows.filter((row) => row.sedeId === sedeId && row.active),
    findById: async (id, sedeId) =>
      rows.find((row) => row.id === id && row.sedeId === sedeId) ?? null,
    create: async (data: BankAccountFields) => {
      const account: BankAccount = {
        ...data,
        id: `account-${rows.length + 1}`,
        createdAt: NOW,
        updatedAt: NOW,
      };
      if (account.isPrimary) rows.forEach((row) => (row.isPrimary = false));
      rows.push(account);
      return { ...account };
    },
    update: async (id, data, sedeId) => {
      const account = rows.find((row) => row.id === id && row.sedeId === sedeId);
      if (!account) return null;
      Object.assign(account, data);
      if (data.isPrimary) rows.forEach((row) => (row.isPrimary = row.id === id));
      return { ...account };
    },
    setPrimary: async (id, sedeId) => {
      const account = rows.find((row) => row.id === id && row.sedeId === sedeId);
      if (!account) return false;
      rows.forEach((row) => (row.isPrimary = row.id === id));
      return true;
    },
    setActive: async (id, active, sedeId) => {
      const account = rows.find((row) => row.id === id && row.sedeId === sedeId);
      if (!account) return null;
      account.active = active;
      return { ...account };
    },
    deleteEligible: async (id, sedeId) => {
      const index = rows.findIndex((row) => row.id === id && row.sedeId === sedeId);
      if (index < 0) return 'notfound';
      if ((donations[id] ?? 0) > 0) return 'hasDonations';
      const [removed] = rows.splice(index, 1);
      if (removed.isPrimary) {
        const replacement = rows.find((row) => row.sedeId === sedeId);
        if (replacement) replacement.isPrimary = true;
      }
      return 'deleted';
    },
  };
  return { rows, donations, repository };
}

export const accountInput = {
  bankName: 'Banco Nuevo',
  accountType: 'corriente',
  accountNumber: '9876-5432-1098',
  holder: 'Iglesia Gracia',
  isPrimary: false,
  active: true,
  sedeId: 'sede-1',
};
