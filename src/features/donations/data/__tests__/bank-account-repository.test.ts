import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, makeAccount } from '../../__tests__/fixtures';

const db = vi.hoisted(() => ({
  findMany: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  updateMany: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    bankAccount: {
      findMany: db.findMany,
      findFirst: db.findFirst,
      create: db.create,
      update: db.update,
      updateMany: db.updateMany,
    },
    $transaction: db.transaction,
  },
}));

import { PrismaBankAccountRepository } from '../bank-account-repository';

const account = makeAccount();

describe('PrismaBankAccountRepository', () => {
  const repository = new PrismaBankAccountRepository();

  beforeEach(() => {
    vi.resetAllMocks();
    db.findMany.mockResolvedValue([account]);
    db.findFirst.mockResolvedValue(account);
    db.create.mockResolvedValue(account);
    db.update.mockResolvedValue(account);
    db.updateMany.mockResolvedValue({ count: 1 });
    db.transaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) =>
      callback({ bankAccount: db }),
    );
  });

  it('siempre filtra por sede y lista activas principal primero', async () => {
    await repository.list('sede-1');
    expect(db.findMany).toHaveBeenCalledWith({
      where: { sedeId: 'sede-1' },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });

    await repository.listActive('sede-1');
    expect(db.findMany).toHaveBeenLastCalledWith({
      where: { sedeId: 'sede-1', active: true },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });

    await repository.findById('account-1', 'sede-2');
    expect(db.findFirst).toHaveBeenCalledWith({ where: { id: 'account-1', sedeId: 'sede-2' } });
  });

  it('marca una principal en transacción desmarcando las demás', async () => {
    await expect(repository.setPrimary('account-1', 'sede-1')).resolves.toBe(true);
    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(db.updateMany).toHaveBeenCalledWith({
      where: { sedeId: 'sede-1', isPrimary: true },
      data: { isPrimary: false },
    });
    expect(db.update).toHaveBeenCalledWith({
      where: { id: 'account-1' },
      data: { isPrimary: true },
    });
  });

  it('no marca principal una cuenta de otra sede', async () => {
    db.findFirst.mockResolvedValue(null);
    await expect(repository.setPrimary('account-1', 'sede-2')).resolves.toBe(false);
    expect(db.updateMany).not.toHaveBeenCalled();
  });

  it('activa/desactiva solo dentro de la sede', async () => {
    await repository.setActive('account-1', false, 'sede-1');
    expect(db.update).toHaveBeenCalledWith({
      where: { id: 'account-1' },
      data: { active: false },
    });

    db.findFirst.mockResolvedValue(null);
    await expect(repository.setActive('account-1', true, 'sede-2')).resolves.toBeNull();
  });
});
