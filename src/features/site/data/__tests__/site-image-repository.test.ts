import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SiteImageRecord } from '../../domain/site-image';

const db = vi.hoisted(() => ({
  settingsFindFirst: vi.fn(),
  findMany: vi.fn(),
  findUnique: vi.fn(),
  create: vi.fn(),
  updateMany: vi.fn(),
  deleteMany: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    churchSettings: { findFirst: db.settingsFindFirst },
    siteImage: {
      findMany: db.findMany,
      findUnique: db.findUnique,
      create: db.create,
      updateMany: db.updateMany,
      deleteMany: db.deleteMany,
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
    sedeId: null,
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
  sedeId: null,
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
    db.updateMany.mockResolvedValue({ count: 1 });
    db.deleteMany.mockResolvedValue({ count: 1 });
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

  it('lee las imágenes globales filtrando sedeId null y orden determinista', async () => {
    await expect(repository.list(null)).resolves.toEqual([record()]);
    expect(db.findMany).toHaveBeenCalledWith({
      where: { sedeId: null },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });
  });

  it('lee las imágenes de una sede filtrando solo su sedeId', async () => {
    db.findMany.mockResolvedValue([record({ sedeId: 'sede-1' })]);

    await expect(repository.list('sede-1')).resolves.toEqual([record({ sedeId: 'sede-1' })]);
    expect(db.findMany).toHaveBeenCalledWith({
      where: { sedeId: 'sede-1' },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });
  });

  it('filtra por slot y ámbito y descarta filas con slot desconocido', async () => {
    db.findMany.mockResolvedValue([record(), record({ id: 'img-2', slot: 'inventado' })]);

    await expect(repository.listBySlot('hero', 'sede-1')).resolves.toEqual([record()]);
    expect(db.findMany).toHaveBeenCalledWith({
      where: { slot: 'hero', sedeId: 'sede-1' },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });
  });

  it('busca por id devolviendo la sede y null cuando no existe', async () => {
    await expect(repository.findById('img-1')).resolves.toEqual(record());
    expect(db.findUnique).toHaveBeenCalledWith({ where: { id: 'img-1' } });

    db.findUnique.mockResolvedValue(null);
    await expect(repository.findById('ausente')).resolves.toBeNull();
  });

  it('crea la referencia con sedeId global o de sede y todos los metadatos', async () => {
    await expect(repository.create(createData)).resolves.toEqual(record());
    expect(db.create).toHaveBeenCalledWith({ data: createData });

    await repository.create({ ...createData, sedeId: 'sede-1' });
    expect(db.create).toHaveBeenLastCalledWith({ data: { ...createData, sedeId: 'sede-1' } });
  });

  it('actualiza el alt solo si la imagen pertenece al ámbito', async () => {
    db.updateMany.mockResolvedValue({ count: 0 });
    await expect(repository.updateAlt('img-1', 'Otra descripción', 'sede-1')).resolves.toBeNull();
    expect(db.updateMany).toHaveBeenCalledWith({
      where: { id: 'img-1', sedeId: 'sede-1' },
      data: { alt: 'Otra descripción' },
    });
    expect(db.findUnique).not.toHaveBeenCalled();

    db.updateMany.mockResolvedValue({ count: 1 });
    db.findUnique.mockResolvedValue(record({ alt: 'Nueva descripción' }));
    await expect(repository.updateAlt('img-1', 'Nueva descripción', null)).resolves.toMatchObject({
      alt: 'Nueva descripción',
    });
    expect(db.updateMany).toHaveBeenLastCalledWith({
      where: { id: 'img-1', sedeId: null },
      data: { alt: 'Nueva descripción' },
    });
  });

  it('reordena en transacción con slot y ámbito sin tocar otros ámbitos', async () => {
    await repository.reorder('hero', ['b', 'a'], 'sede-1');

    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(db.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: 'b', slot: 'hero', sedeId: 'sede-1' },
      data: { position: 0 },
    });
    expect(db.updateMany).toHaveBeenNthCalledWith(2, {
      where: { id: 'a', slot: 'hero', sedeId: 'sede-1' },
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

    await injectedRepository.reorder('hero', ['a', 'b'], null);

    expect(injectedTransaction).toHaveBeenCalledTimes(1);
    expect(injectedUpdateMany).toHaveBeenCalledTimes(2);
    expect(db.transaction).not.toHaveBeenCalled();
  });

  it('borra solo la imagen del ámbito y devuelve la clave del objeto retirado', async () => {
    db.findUnique.mockResolvedValue(record({ sedeId: 'sede-1' }));
    await expect(repository.delete('img-1', 'sede-1')).resolves.toEqual(record({ sedeId: 'sede-1' }));
    expect(db.deleteMany).toHaveBeenCalledWith({
      where: { id: 'img-1', sedeId: 'sede-1' },
    });
  });

  it('no borra una imagen de otro ámbito ni una inexistente', async () => {
    db.findUnique.mockResolvedValue(record({ sedeId: 'sede-2' }));
    await expect(repository.delete('img-1', 'sede-1')).resolves.toBeNull();
    expect(db.deleteMany).not.toHaveBeenCalled();

    db.findUnique.mockResolvedValue(null);
    await expect(repository.delete('ausente', null)).resolves.toBeNull();
    expect(db.deleteMany).not.toHaveBeenCalled();
  });
});
