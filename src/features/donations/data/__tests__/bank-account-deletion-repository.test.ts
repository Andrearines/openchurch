import { beforeEach, describe, expect, it, vi } from 'vitest';

interface FakeAccount {
  id: string;
  sedeId: string;
  isPrimary: boolean;
  createdAt: Date;
}

interface FakeDonation {
  id: string;
  sedeId: string;
  bankAccountId: string | null;
  status: 'pending' | 'confirmed';
}

interface FindWhere {
  id?: string | { not: string };
  sedeId?: string;
}

const state = vi.hoisted(() => ({
  accounts: [] as FakeAccount[],
  donations: [] as FakeDonation[],
  calls: [] as string[],
  countWheres: [] as Record<string, unknown>[],
  deleteWheres: [] as Record<string, unknown>[],
  updateWheres: [] as Record<string, unknown>[],
  findError: null as Error | null,
  countError: null as Error | null,
  deleteError: null as Error | null,
  updateError: null as Error | null,
  deleteCount: 1,
}));

vi.mock('@/lib/db/prisma-client', () => {
  const matchesWhere = (account: FakeAccount, where: FindWhere): boolean => {
    if (where.id !== undefined) {
      if (typeof where.id === 'string') {
        if (account.id !== where.id) return false;
      } else if (account.id === where.id.not) {
        return false;
      }
    }
    if (where.sedeId !== undefined && account.sedeId !== where.sedeId) return false;
    return true;
  };

  const tx = {
    bankAccount: {
      findFirst: async ({ where }: { where: FindWhere }) => {
        state.calls.push('find:account');
        if (state.findError) throw state.findError;
        const rows = state.accounts
          .filter((account) => matchesWhere(account, where))
          .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
        return rows[0] ? { ...rows[0] } : null;
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<FakeAccount> }) => {
        state.calls.push('update:account');
        state.updateWheres.push(where);
        if (state.updateError) throw state.updateError;
        const row = state.accounts.find((account) => account.id === where.id);
        if (!row) return null;
        Object.assign(row, data);
        return { ...row };
      },
      deleteMany: async ({ where }: { where: { id: string; sedeId: string } }) => {
        state.calls.push('delete:account');
        state.deleteWheres.push(where);
        if (state.deleteError) throw state.deleteError;
        if (state.deleteCount === 0) return { count: 0 };
        const before = state.accounts.length;
        state.accounts = state.accounts.filter(
          (account) => !(account.id === where.id && account.sedeId === where.sedeId),
        );
        return { count: before - state.accounts.length };
      },
    },
    donation: {
      count: async ({ where }: { where: Record<string, unknown> }) => {
        state.calls.push('count:donations');
        state.countWheres.push(where);
        if (state.countError) throw state.countError;
        return state.donations.filter(
          (donation) => donation.bankAccountId === where.bankAccountId,
        ).length;
      },
    },
  };

  return {
    prisma: {
      $transaction: async (callback: (client: typeof tx) => Promise<unknown>) => {
        const accounts = state.accounts.map((account) => ({ ...account }));
        const donations = state.donations.map((donation) => ({ ...donation }));
        try {
          return await callback(tx);
        } catch (error) {
          state.accounts = accounts;
          state.donations = donations;
          throw error;
        }
      },
    },
  };
});

import { PrismaBankAccountRepository } from '../bank-account-repository';

function account(overrides: Partial<FakeAccount> = {}): FakeAccount {
  return {
    id: 'account-1',
    sedeId: 'sede-1',
    isPrimary: false,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function donation(overrides: Partial<FakeDonation> = {}): FakeDonation {
  return {
    id: 'donation-1',
    sedeId: 'sede-1',
    bankAccountId: 'account-1',
    status: 'pending',
    ...overrides,
  };
}

describe('PrismaBankAccountRepository.deleteEligible', () => {
  const repository = new PrismaBankAccountRepository();

  beforeEach(() => {
    vi.clearAllMocks();
    state.accounts = [account()];
    state.donations = [];
    state.calls = [];
    state.countWheres = [];
    state.deleteWheres = [];
    state.updateWheres = [];
    state.findError = null;
    state.countError = null;
    state.deleteError = null;
    state.updateError = null;
    state.deleteCount = 1;
  });

  it('borra una cuenta sin donaciones con filtro de id y sede', async () => {
    await expect(repository.deleteEligible('account-1', 'sede-1')).resolves.toBe('deleted');

    expect(state.calls).toEqual(['find:account', 'count:donations', 'delete:account']);
    expect(state.countWheres).toEqual([{ bankAccountId: 'account-1' }]);
    expect(state.deleteWheres).toEqual([{ id: 'account-1', sedeId: 'sede-1' }]);
    expect(state.accounts).toHaveLength(0);
  });

  it('no borra ni promueve una cuenta con donaciones y devuelve hasDonations', async () => {
    state.donations = [donation(), donation({ id: 'donation-2', status: 'confirmed' })];

    await expect(repository.deleteEligible('account-1', 'sede-1')).resolves.toBe('hasDonations');

    expect(state.calls).toEqual(['find:account', 'count:donations']);
    expect(state.accounts).toHaveLength(1);
    expect(state.updateWheres).toEqual([]);
  });

  it('promueve otra cuenta de la misma sede en la misma transacción al borrar la principal', async () => {
    state.accounts = [
      account({ id: 'otra-sede', sedeId: 'sede-2', createdAt: new Date('2025-01-01T00:00:00.000Z') }),
      account({ id: 'primary', isPrimary: true, createdAt: new Date('2026-01-01T00:00:00.000Z') }),
      account({ id: 'replacement', createdAt: new Date('2026-02-01T00:00:00.000Z') }),
    ];

    await expect(repository.deleteEligible('primary', 'sede-1')).resolves.toBe('deleted');

    expect(state.calls).toEqual([
      'find:account',
      'count:donations',
      'delete:account',
      'find:account',
      'update:account',
    ]);
    expect(state.updateWheres).toEqual([{ id: 'replacement' }]);
    expect(state.accounts.map((row) => row.id)).toEqual(['otra-sede', 'replacement']);
    expect(state.accounts.find((row) => row.id === 'replacement')?.isPrimary).toBe(true);
    expect(state.accounts.find((row) => row.id === 'otra-sede')?.isPrimary).toBe(false);
  });

  it('no promueve nada si la principal es la única cuenta de la sede', async () => {
    state.accounts = [account({ id: 'primary', isPrimary: true })];
    state.accounts.push(account({ id: 'otra-sede', sedeId: 'sede-2' }));

    await expect(repository.deleteEligible('primary', 'sede-1')).resolves.toBe('deleted');

    expect(state.calls).toEqual([
      'find:account',
      'count:donations',
      'delete:account',
      'find:account',
    ]);
    expect(state.accounts).toHaveLength(1);
    expect(state.accounts[0].id).toBe('otra-sede');
    expect(state.accounts[0].isPrimary).toBe(false);
  });

  it('devuelve notfound sin contar ni borrar cuando no existe en la sede', async () => {
    state.accounts = [account({ id: 'account-1', sedeId: 'sede-2' })];

    await expect(repository.deleteEligible('account-1', 'sede-1')).resolves.toBe('notfound');

    expect(state.calls).toEqual(['find:account']);
    expect(state.accounts).toHaveLength(1);
  });

  it('devuelve notfound sin promover si la fila desaparece en la carrera', async () => {
    state.accounts = [account({ id: 'primary', isPrimary: true }), account({ id: 'replacement' })];
    state.deleteCount = 0;

    await expect(repository.deleteEligible('primary', 'sede-1')).resolves.toBe('notfound');

    expect(state.calls).toEqual(['find:account', 'count:donations', 'delete:account']);
    expect(state.accounts).toHaveLength(2);
    expect(state.accounts.find((row) => row.id === 'replacement')?.isPrimary).toBe(false);
  });

  it('restaura la promoción y la cuenta si falla la actualización dentro de la transacción', async () => {
    state.accounts = [account({ id: 'primary', isPrimary: true }), account({ id: 'replacement' })];
    state.updateError = new Error('SQL RUSTFS_SECRET_ACCESS_KEY=secreto');

    await expect(repository.deleteEligible('primary', 'sede-1')).rejects.toThrow('SQL');

    expect(state.accounts.map((row) => row.id)).toEqual(['primary', 'replacement']);
    expect(state.accounts.find((row) => row.id === 'primary')?.isPrimary).toBe(true);
    expect(state.accounts.find((row) => row.id === 'replacement')?.isPrimary).toBe(false);
  });

  it('propaga fallos de conteo o lectura sin borrar la cuenta', async () => {
    state.countError = new Error('BD caída');
    await expect(repository.deleteEligible('account-1', 'sede-1')).rejects.toThrow('BD caída');
    expect(state.accounts).toHaveLength(1);

    state.countError = null;
    state.findError = new Error('lectura fallida');
    await expect(repository.deleteEligible('account-1', 'sede-1')).rejects.toThrow('lectura fallida');
    expect(state.accounts).toHaveLength(1);
  });
});
