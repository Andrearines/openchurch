import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hashSessionToken } from '../../domain/session';
import { NOW } from '../../__tests__/fixtures';

const db = vi.hoisted(() => ({
  create: vi.fn(),
  findUnique: vi.fn(),
  deleteMany: vi.fn(),
}));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: { session: { create: db.create, findUnique: db.findUnique, deleteMany: db.deleteMany } },
}));

import { PrismaSessionRepository } from '../session-repository';

describe('PrismaSessionRepository', () => {
  const repository = new PrismaSessionRepository();
  const tokenHash = hashSessionToken('token-opaco');
  const expiresAt = new Date(NOW.getTime() + 1000);

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('crea la fila con el hash del token en la columna token', async () => {
    await repository.create({ tokenHash, userId: 'user-1', expiresAt });

    expect(db.create).toHaveBeenCalledWith({
      data: { token: tokenHash, userId: 'user-1', expiresAt },
    });
  });

  it('devuelve la sesión vigente por hash y rechaza la expirada', async () => {
    db.findUnique.mockResolvedValue({ token: tokenHash, userId: 'user-1', expiresAt });
    await expect(repository.findActiveByHash(tokenHash, NOW)).resolves.toEqual({
      tokenHash,
      userId: 'user-1',
      expiresAt,
    });

    db.findUnique.mockResolvedValue({
      token: tokenHash,
      userId: 'user-1',
      expiresAt: new Date(NOW.getTime() - 1),
    });
    await expect(repository.findActiveByHash(tokenHash, NOW)).resolves.toBeNull();
    db.findUnique.mockResolvedValue(null);
    await expect(repository.findActiveByHash(tokenHash, NOW)).resolves.toBeNull();
  });

  it('borra por hash y purga expiradas', async () => {
    db.deleteMany.mockResolvedValue({ count: 2 });

    await repository.deleteByHash(tokenHash);
    expect(db.deleteMany).toHaveBeenCalledWith({ where: { token: tokenHash } });

    await expect(repository.purgeExpired(NOW)).resolves.toBe(2);
    expect(db.deleteMany).toHaveBeenLastCalledWith({
      where: { expiresAt: { lt: NOW } },
    });
  });
});
