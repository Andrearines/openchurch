import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SiteImageRecord } from '../../domain/site-image';

const db = vi.hoisted(() => ({
  settingsFindFirst: vi.fn(),
  findMany: vi.fn(),
  findUnique: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  updateMany: vi.fn(),
  delete: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    churchSettings: { findFirst: db.settingsFindFirst },
    siteImage: {
      findMany: db.findMany,
      findUnique: db.findUnique,
      create: db.create,
      update: db.update,
      updateMany: db.updateMany,
      delete: db.delete,
    },
    $transaction: db.transaction,
  },
}));

import { PrismaSiteImageRepository } from '../site-image-repository';

const NOW = new Date('2026-12-19T10:00:00.000Z');

function record(overrides: Partial<SiteImageRecord> = {}): SiteImageRecord {
  return {
    id: 'img-1',
    settingsId: 'church-1',
    slot: 'hero',
    objectKey: 'site/abc.png',
    mime: 'image/png',
    size: 8,
    alt: 'Comunidad reunida',
    position: 0,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

const createData = {
  settingsId: 'church-1',
  slot: 'hero' as const,
  objectKey: 'site/abc.png',
  mime: 'image/png',
  size: 8,
  alt: 'Comunidad reunida',
  position: 0,
};

describe('PrismaSiteImageRepository', () => {
  const repository = new PrismaSiteImageRepository();

  beforeEach(() => {
    vi.resetAllMocks();
    db.settingsFindFirst.mockResolvedValue({ id: 'church-1' });
    db.findMany.mockResolvedValue([record()]);
    db.findUnique.mockResolvedValue(record());
    db.create.mockImplementation(async ({ data }: { data: Partial<SiteImageRecord> }) => ({
      ...record(),
      ...data,
    }));
    db.update.mockImplementation(async ({ data }: { data: Partial<SiteImageRecord> }) => ({
      ...record(),
      ...data,
    }));
    db.updateMany.mockResolvedValue({ count: 1 });
    db.delete.mockResolvedValue(record());
    db.transaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) =>
      callback({ siteImage: { updateMany: db.updateMany } }),
    );
  });

  it('resuelve el id de la configuración existente sin inventarlo', async () => {
    await expect(repository.findSettingsId()).resolves.toBe('church-1');
    expect(db.settingsFindFirst).toHaveBeenCalledWith({
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });

    db.settingsFindFirst.mockResolvedValue(null);
    await expect(repository.findSettingsId()).resolves.toBeNull();
  });

  it('lee todas las imágenes con orden determinista', async () => {
    await expect(repository.list()).resolves.toEqual([record()]);
    expect(db.findMany).toHaveBeenCalledWith({
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });
  });

  it('filtra por slot y descarta filas con slot desconocido', async () => {
    db.findMany.mockResolvedValue([record(), record({ id: 'img-2', slot: 'inventado' })]);

    await expect(repository.listBySlot('hero')).resolves.toEqual([record()]);
    expect(db.findMany).toHaveBeenCalledWith({
      where: { slot: 'hero' },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });
  });

  it('busca por id y devuelve null cuando no existe', async () => {
    await expect(repository.findById('img-1')).resolves.toEqual(record());
    expect(db.findUnique).toHaveBeenCalledWith({ where: { id: 'img-1' } });

    db.findUnique.mockResolvedValue(null);
    await expect(repository.findById('ausente')).resolves.toBeNull();
  });

  it('crea la referencia asociada a ChurchSettings con todos los metadatos', async () => {
    await expect(repository.create(createData)).resolves.toEqual(record());
    expect(db.create).toHaveBeenCalledWith({ data: createData });
  });

  it('no intenta actualizar el alt de una imagen inexistente', async () => {
    db.findUnique.mockResolvedValue(null);

    await expect(repository.updateAlt('ausente', 'Otra descripción')).resolves.toBeNull();
    expect(db.update).not.toHaveBeenCalled();
  });

  it('actualiza solo el alt de la imagen encontrada', async () => {
    await expect(repository.updateAlt('img-1', 'Nueva descripción')).resolves.toMatchObject({
      alt: 'Nueva descripción',
    });
    expect(db.update).toHaveBeenCalledWith({
      where: { id: 'img-1' },
      data: { alt: 'Nueva descripción' },
    });
  });

  it('reordena en transacción sin tocar otros slots', async () => {
    await repository.reorder('hero', ['b', 'a']);

    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(db.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: 'b', slot: 'hero' },
      data: { position: 0 },
    });
    expect(db.updateMany).toHaveBeenNthCalledWith(2, {
      where: { id: 'a', slot: 'hero' },
      data: { position: 1 },
    });
  });

  it('abre la transacción con el cliente inyectado, no con el global', async () => {
    const injectedUpdateMany = vi.fn().mockResolvedValue({ count: 1 });
    const injectedTransaction = vi.fn(
      async (callback: (tx: unknown) => Promise<unknown>) =>
        callback({ siteImage: { updateMany: injectedUpdateMany } }),
    );
    const injectedRepository = new PrismaSiteImageRepository({
      siteImage: { updateMany: injectedUpdateMany },
      $transaction: injectedTransaction,
    } as unknown as ConstructorParameters<typeof PrismaSiteImageRepository>[0]);

    await injectedRepository.reorder('hero', ['a', 'b']);

    expect(injectedTransaction).toHaveBeenCalledTimes(1);
    expect(injectedUpdateMany).toHaveBeenCalledTimes(2);
    expect(db.transaction).not.toHaveBeenCalled();
  });

  it('borra la referencia y devuelve la clave del objeto retirado', async () => {
    await expect(repository.delete('img-1')).resolves.toEqual(record());
    expect(db.delete).toHaveBeenCalledWith({ where: { id: 'img-1' } });

    db.findUnique.mockResolvedValue(null);
    await expect(repository.delete('ausente')).resolves.toBeNull();
    expect(db.delete).toHaveBeenCalledTimes(1);
  });
});
