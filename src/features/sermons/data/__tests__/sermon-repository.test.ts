import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSermon, NOW } from '../../__tests__/fixtures';

const db = vi.hoisted(() => ({
  findMany: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  updateMany: vi.fn(),
}));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    sermon: {
      findMany: db.findMany,
      findFirst: db.findFirst,
      create: db.create,
      update: db.update,
      updateMany: db.updateMany,
    },
  },
}));

import { PrismaSermonRepository } from '../sermon-repository';

const sermon = makeSermon();

describe('PrismaSermonRepository', () => {
  const repository = new PrismaSermonRepository();

  beforeEach(() => {
    vi.resetAllMocks();
    db.findMany.mockResolvedValue([sermon]);
    db.findFirst.mockResolvedValue(sermon);
    db.create.mockResolvedValue(sermon);
    db.update.mockResolvedValue(sermon);
    db.updateMany.mockResolvedValue({ count: 1 });
  });

  it('filtra listados y búsquedas por sedeId', async () => {
    await repository.list(null);
    expect(db.findMany).toHaveBeenCalledWith({
      where: { sedeId: null },
      orderBy: { preachedAt: 'desc' },
    });

    await repository.findById('sermon-1', 'sede-1');
    expect(db.findFirst).toHaveBeenCalledWith({ where: { id: 'sermon-1', sedeId: 'sede-1' } });

    await repository.findBySlug('predica-uno', null);
    expect(db.findFirst).toHaveBeenLastCalledWith({
      where: { slug: 'predica-uno', sedeId: null },
    });
  });

  it('publica solo borradores del ámbito', async () => {
    await expect(repository.publish('sermon-1', null, NOW)).resolves.toEqual(sermon);
    expect(db.updateMany).toHaveBeenCalledWith({
      where: { id: 'sermon-1', sedeId: null, status: 'draft' },
      data: { status: 'published', publishedAt: NOW },
    });

    db.updateMany.mockResolvedValue({ count: 0 });
    await expect(repository.publish('sermon-1', 'sede-2', NOW)).resolves.toBeNull();
  });
});
