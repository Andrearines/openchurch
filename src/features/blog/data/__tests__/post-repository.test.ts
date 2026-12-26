import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePost, NOW } from '../../__tests__/fixtures';

const db = vi.hoisted(() => ({
  findMany: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  updateMany: vi.fn(),
  deleteMany: vi.fn(),
}));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    post: {
      findMany: db.findMany,
      findFirst: db.findFirst,
      create: db.create,
      update: db.update,
      updateMany: db.updateMany,
      deleteMany: db.deleteMany,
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
    db.deleteMany.mockResolvedValue({ count: 1 });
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

  it('elimina solo artículos del ámbito y devuelve la fila retirada con su portada', async () => {
    const withCover = makePost({ id: 'post-1', coverKey: 'posts/cover.png', sedeId: 'sede-1' });
    db.findFirst.mockResolvedValue(withCover);

    await expect(repository.delete('post-1', 'sede-1')).resolves.toEqual(withCover);
    expect(db.findFirst).toHaveBeenCalledWith({
      where: { id: 'post-1', sedeId: 'sede-1' },
    });
    expect(db.deleteMany).toHaveBeenCalledWith({
      where: { id: 'post-1', sedeId: 'sede-1' },
    });
  });

  it('filtra el borrado global con sedeId null', async () => {
    const globalPost = makePost({ id: 'post-global', sedeId: null });
    db.findFirst.mockResolvedValue(globalPost);

    await expect(repository.delete('post-global', null)).resolves.toEqual(globalPost);
    expect(db.deleteMany).toHaveBeenCalledWith({
      where: { id: 'post-global', sedeId: null },
    });
  });

  it('no borra artículos de otra sede ni inexistentes', async () => {
    db.findFirst.mockResolvedValue(null);

    await expect(repository.delete('post-1', 'sede-2')).resolves.toBeNull();
    expect(db.deleteMany).not.toHaveBeenCalled();
  });

  it('devuelve null si la fila desaparece antes del borrado', async () => {
    db.deleteMany.mockResolvedValue({ count: 0 });

    await expect(repository.delete('post-1', 'sede-1')).resolves.toBeNull();
  });
});
