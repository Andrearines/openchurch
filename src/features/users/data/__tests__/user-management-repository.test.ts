import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  findMany: vi.fn(),
  findUnique: vi.fn(),
  updateMany: vi.fn(),
}));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    user: { findMany: db.findMany, findUnique: db.findUnique, updateMany: db.updateMany },
  },
}));

import { PrismaUserManagementRepository } from '../user-management-repository';

const row = {
  id: 'u-1',
  name: 'Ana Pérez',
  email: 'ana@gracia.org',
  role: 'PASTOR',
  isSuperadmin: false,
  sedeId: 'sede-1',
  sede: { name: 'Templo Principal' },
};

describe('PrismaUserManagementRepository', () => {
  const repository = new PrismaUserManagementRepository();

  beforeEach(() => {
    vi.resetAllMocks();
    db.findMany.mockResolvedValue([row]);
    db.findUnique.mockResolvedValue(row);
    db.updateMany.mockResolvedValue({ count: 1 });
  });

  it('lista todos los usuarios para el superadmin y solo los de la sede para el resto', async () => {
    await expect(repository.listForScope(null)).resolves.toEqual([
      expect.objectContaining({ id: 'u-1', sedeName: 'Templo Principal' }),
    ]);
    expect(db.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: undefined }));

    await expect(repository.listForScope('sede-1')).resolves.toHaveLength(1);
    expect(db.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { sedeId: 'sede-1' } }),
    );
  });

  it('busca por id y actualiza el rol sin poder modificar al superadmin', async () => {
    await expect(repository.findById('u-1')).resolves.toMatchObject({ email: row.email });
    expect(db.findUnique).toHaveBeenCalledWith({ where: { id: 'u-1' }, select: expect.any(Object) });

    await expect(repository.updateRole('u-1', 'VIEWER')).resolves.toBeUndefined();
    expect(db.updateMany).toHaveBeenCalledWith({
      where: { id: 'u-1', isSuperadmin: false },
      data: { role: 'VIEWER' },
    });

    db.updateMany.mockResolvedValue({ count: 0 });
    await expect(repository.updateRole('u-super', 'ADMIN')).rejects.toThrow(
      /superadministrador/i,
    );
  });
});
