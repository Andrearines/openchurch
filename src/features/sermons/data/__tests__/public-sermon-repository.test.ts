import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublishedSermon } from '../../__tests__/fixtures';

const db = vi.hoisted(() => ({ findMany: vi.fn(), findFirst: vi.fn() }));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: { sermon: { findMany: db.findMany, findFirst: db.findFirst } },
}));

import { PrismaPublicSermonRepository } from '../public-sermon-repository';

const sermon = makePublishedSermon();

describe('PrismaPublicSermonRepository', () => {
  const repository = new PrismaPublicSermonRepository();

  beforeEach(() => {
    vi.resetAllMocks();
    db.findMany.mockResolvedValue([sermon]);
    db.findFirst.mockResolvedValue(sermon);
  });

  it('filtra publicados y ámbito global en Prisma', async () => {
    await expect(repository.listPublished(null)).resolves.toEqual([sermon]);
    expect(db.findMany).toHaveBeenCalledWith({
      where: { status: 'published', sedeId: null },
      orderBy: { preachedAt: 'desc' },
      select: expect.objectContaining({ audioKey: true, body: true, passage: true }),
    });
  });

  it('filtra publicados y ámbito de sede en Prisma', async () => {
    await repository.findPublishedBySlug(sermon.slug, 'sede-1');
    expect(db.findFirst).toHaveBeenCalledWith({
      where: { slug: sermon.slug, status: 'published', sedeId: 'sede-1' },
      select: expect.any(Object),
    });
  });

  it('no devuelve borradores', async () => {
    db.findFirst.mockResolvedValue(null);
    await expect(repository.findPublishedBySlug('borrador', 'sede-2')).resolves.toBeNull();
  });
});
