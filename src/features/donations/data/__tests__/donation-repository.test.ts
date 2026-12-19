import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeDonation, NOW } from '../../__tests__/donation-fixtures';

const db = vi.hoisted(() => ({
  findMany: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
  updateMany: vi.fn(),
}));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: { donation: db },
}));

import { PrismaDonationRepository } from '../donation-repository';

const donation = makeDonation();

describe('PrismaDonationRepository', () => {
  const repository = new PrismaDonationRepository();

  beforeEach(() => {
    vi.resetAllMocks();
    db.findMany.mockResolvedValue([donation]);
    db.findFirst.mockResolvedValue(donation);
    db.create.mockResolvedValue(donation);
    db.updateMany.mockResolvedValue({ count: 1 });
  });

  it('filtra siempre por sede y por estado', async () => {
    await repository.list('sede-1', 'pending');
    expect(db.findMany).toHaveBeenCalledWith({
      where: { sedeId: 'sede-1', status: 'pending' },
      orderBy: { declaredAt: 'desc' },
    });

    await repository.list(null, 'confirmed');
    expect(db.findMany).toHaveBeenLastCalledWith({
      where: { status: 'confirmed' },
      orderBy: { declaredAt: 'desc' },
    });
  });

  it('confirma solo pendientes con updateMany idempotente', async () => {
    await expect(repository.confirm('donation-1', 'sede-1', 'user-1', NOW)).resolves.toMatchObject({
      updated: true,
    });
    expect(db.updateMany).toHaveBeenCalledWith({
      where: { id: 'donation-1', sedeId: 'sede-1', status: 'pending' },
      data: { status: 'confirmed', confirmedById: 'user-1', confirmedAt: NOW },
    });

    db.updateMany.mockResolvedValue({ count: 0 });
    const result = await repository.confirm('donation-1', 'sede-1', 'user-1', NOW);
    expect(result.updated).toBe(false);
    expect(result.donation).not.toBeNull();
  });

  it('no confirma donación de otra sede', async () => {
    db.updateMany.mockResolvedValue({ count: 0 });
    db.findFirst.mockResolvedValue(null);
    await expect(repository.confirm('donation-1', 'sede-2', 'user-1', NOW)).resolves.toMatchObject({
      updated: false,
      donation: null,
    });
  });
});
