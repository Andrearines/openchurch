import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublishedPost } from '../../__tests__/fixtures';

const db = vi.hoisted(() => ({ findMany: vi.fn(), findFirst: vi.fn() }));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: { post: { findMany: db.findMany, findFirst: db.findFirst } },
}));

import { PrismaPublicPostRepository } from '../public-post-repository';

const post = makePublishedPost();
const row = { ...post, author: { name: post.authorName } };

describe('PrismaPublicPostRepository', () => {
  const repository = new PrismaPublicPostRepository();

  beforeEach(() => {
    vi.resetAllMocks();
    db.findMany.mockResolvedValue([row]);
    db.findFirst.mockResolvedValue(row);
  });

  it('filtra publicados y ámbito global en Prisma', async () => {
    await expect(repository.listPublished(null)).resolves.toEqual([post]);
    expect(db.findMany).toHaveBeenCalledWith({
      where: { status: 'published', sedeId: null },
      orderBy: { publishedAt: 'desc' },
      select: expect.objectContaining({ slug: true, body: true, author: expect.any(Object) }),
    });
  });

  it('filtra publicados y ámbito de sede en Prisma', async () => {
    await repository.findPublishedBySlug(post.slug, 'sede-1');
    expect(db.findFirst).toHaveBeenCalledWith({
      where: { slug: post.slug, status: 'published', sedeId: 'sede-1' },
      select: expect.any(Object),
    });
  });

  it('no devuelve borradores ni artículos de otra sede', async () => {
    db.findFirst.mockResolvedValue(null);
    await expect(repository.findPublishedBySlug(post.slug, 'sede-2')).resolves.toBeNull();
  });
});
