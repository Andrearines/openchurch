import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSede } from '../../__tests__/fixtures';

const db = vi.hoisted(() => ({
  findMany: vi.fn(),
  findUnique: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  updateMany: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    sede: {
      findMany: db.findMany,
      findUnique: db.findUnique,
      create: db.create,
      update: db.update,
      updateMany: db.updateMany,
    },
    $transaction: db.transaction,
  },
}));

import { PrismaSedeRepository } from '../sede-repository';

describe('PrismaSedeRepository', () => {
  const repository = new PrismaSedeRepository();
  const sede = makeSede();

  beforeEach(() => {
    vi.resetAllMocks();
    db.findMany.mockResolvedValue([sede]);
    db.findUnique.mockResolvedValue(sede);
    db.create.mockResolvedValue(sede);
    db.update.mockResolvedValue(sede);
    db.updateMany.mockResolvedValue({ count: 1 });
    db.transaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) =>
      callback({
        sede: {
          findMany: db.findMany,
          findUnique: db.findUnique,
          create: db.create,
          update: db.update,
          updateMany: db.updateMany,
        },
      }),
    );
  });

  it('lista y busca por slug e id', async () => {
    await expect(repository.list()).resolves.toEqual([sede]);
    expect(db.findMany).toHaveBeenCalledWith({ orderBy: { createdAt: 'asc' } });

    await expect(repository.findBySlug(sede.slug)).resolves.toEqual(sede);
    expect(db.findUnique).toHaveBeenCalledWith({ where: { slug: sede.slug } });

    await expect(repository.findById(sede.id)).resolves.toEqual(sede);
    expect(db.findUnique).toHaveBeenLastCalledWith({ where: { id: sede.id } });
  });

  it('crea y actualiza con todos los campos, incluido el logo', async () => {
    const data = {
      name: sede.name,
      slug: sede.slug,
      location: sede.location,
      city: sede.city,
      address: sede.address,
      pastorName: sede.pastorName,
      pastorEmail: sede.pastorEmail,
      logoKey: 'sedes/templo/logo.png',
      logoMime: 'image/png',
      logoSize: 10,
      isMain: true,
    };

    await repository.create(data);
    expect(db.create).toHaveBeenCalledWith({ data });
    await repository.update(sede.id, data);
    expect(db.update).toHaveBeenCalledWith({ where: { id: sede.id }, data });
  });

  it('desmarca las principales y ejecuta create/update dentro de una transacción', async () => {
    await repository.clearMain();
    expect(db.updateMany).toHaveBeenCalledWith({
      where: { isMain: true },
      data: { isMain: false },
    });

    const result = await repository.transaction(async (tx) => {
      await tx.clearMain();
      return tx.create({
        name: 'Sede Norte',
        slug: 'sede-norte',
        location: null,
        city: null,
        address: null,
        pastorName: 'David',
        pastorEmail: 'david@gracia.org',
        logoKey: null,
        logoMime: null,
        logoSize: null,
        isMain: true,
      });
    });

    expect(result).toEqual(sede);
    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(db.updateMany).toHaveBeenCalledTimes(2);
    expect(db.create).toHaveBeenCalledTimes(1);
  });
});
