import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePost, NOW } from '../../__tests__/fixtures';

const db = vi.hoisted(() => ({
  findMany: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  updateMany: vi.fn(),
}));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    post: {
      findMany: db.findMany,
      findFirst: db.findFirst,
      create: db.create,
      update: db.update,
      updateMany: db.updateMany,
    },
  },
}));

import { PrismaPostRepository } from '../post-repository';

const post = makePost();

describe('PrismaPostRepository', () => {
  const repository = new PrismaPostRepository();

  beforeEach(() => {
    vi.resetAllMocks();
    db.findMany.mockResolvedValue([post]);
    db.findFirst.mockResolvedValue(post);
    db.create.mockResolvedValue(post);
    db.update.mockResolvedValue(post);
    db.updateMany.mockResolvedValue({ count: 1 });
  });

  it('filtra listados y búsquedas por sedeId, incluido null = global', async () => {
    await repository.list(null);
    expect(db.findMany).toHaveBeenCalledWith({
      where: { sedeId: null },
      orderBy: { createdAt: 'desc' },
    });

    await repository.findById('post-1', 'sede-2');
    expect(db.findFirst).toHaveBeenCalledWith({ where: { id: 'post-1', sedeId: 'sede-2' } });

    await repository.findBySlug('articulo-uno', null);
    expect(db.findFirst).toHaveBeenLastCalledWith({
      where: { slug: 'articulo-uno', sedeId: null },
    });
  });

  it('no actualiza un artículo de otra sede', async () => {
    db.findFirst.mockResolvedValue(null);
    await expect(
      repository.update('post-1', { ...post, slug: 'otro' }, 'sede-2'),
    ).resolves.toBeNull();
    expect(db.update).not.toHaveBeenCalled();
  });

  it('publica solo borradores del ámbito y fija publishedAt', async () => {
    await expect(repository.publish('post-1', 'sede-1', NOW)).resolves.toEqual(post);
    expect(db.updateMany).toHaveBeenCalledWith({
      where: { id: 'post-1', sedeId: 'sede-1', status: 'draft' },
      data: { status: 'published', publishedAt: NOW },
    });

    db.updateMany.mockResolvedValue({ count: 0 });
    await expect(repository.publish('post-1', 'sede-2', NOW)).resolves.toBeNull();
  });
});
