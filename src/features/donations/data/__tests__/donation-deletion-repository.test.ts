import { beforeEach, describe, expect, it, vi } from 'vitest';

interface FakeDonation {
  id: string;
  sedeId: string;
  status: 'pending' | 'confirmed';
}

const state = vi.hoisted(() => ({
  donations: [] as FakeDonation[],
  deleteWheres: [] as Record<string, unknown>[],
  deleteError: null as Error | null,
}));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    donation: {
      deleteMany: async ({ where }: { where: Record<string, unknown> }) => {
        state.deleteWheres.push(where);
        if (state.deleteError) throw state.deleteError;
        const before = state.donations.length;
        state.donations = state.donations.filter(
          (donation) =>
            !(
              donation.id === where.id &&
              donation.sedeId === where.sedeId &&
              donation.status === where.status
            ),
        );
        return { count: before - state.donations.length };
      },
    },
  },
}));

import { PrismaDonationRepository } from '../donation-repository';

describe('PrismaDonationRepository.deletePending', () => {
  const repository = new PrismaDonationRepository();

  beforeEach(() => {
    vi.clearAllMocks();
    state.donations = [
      { id: 'pending-1', sedeId: 'sede-1', status: 'pending' },
      { id: 'confirmed-1', sedeId: 'sede-1', status: 'confirmed' },
      { id: 'pending-2', sedeId: 'sede-2', status: 'pending' },
    ];
    state.deleteWheres = [];
    state.deleteError = null;
  });

  it('borra solo pendientes con filtro exacto de id, sede y estado', async () => {
    await expect(repository.deletePending('pending-1', 'sede-1')).resolves.toBe(true);

    expect(state.deleteWheres).toEqual([
      { id: 'pending-1', sedeId: 'sede-1', status: 'pending' },
    ]);
    expect(state.donations.map((row) => row.id)).toEqual(['confirmed-1', 'pending-2']);
  });

  it('no borra una confirmada aunque coincida id y sede', async () => {
    await expect(repository.deletePending('confirmed-1', 'sede-1')).resolves.toBe(false);

    expect(state.donations.map((row) => row.id)).toEqual(['pending-1', 'confirmed-1', 'pending-2']);
  });

  it('no borra una pendiente de otra sede', async () => {
    await expect(repository.deletePending('pending-2', 'sede-1')).resolves.toBe(false);

    expect(state.donations.map((row) => row.id)).toContain('pending-2');
  });

  it('propaga el fallo de BD sin borrar la fila', async () => {
    state.deleteError = new Error('DATABASE_URL=postgres://user:clave@host/db');

    await expect(repository.deletePending('pending-1', 'sede-1')).rejects.toThrow('DATABASE_URL');
    expect(state.donations).toHaveLength(3);
  });
});
