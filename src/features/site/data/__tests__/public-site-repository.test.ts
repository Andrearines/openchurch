import { beforeEach, describe, expect, it, vi } from 'vitest';
import { churchFixture, sedeFixture } from '../../__tests__/fixtures';

const db = vi.hoisted(() => ({ findFirst: vi.fn(), findUnique: vi.fn(), findMany: vi.fn() }));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    churchSettings: { findFirst: db.findFirst },
    sede: { findUnique: db.findUnique, findMany: db.findMany },
  },
}));

import { PrismaPublicSiteRepository } from '../public-site-repository';

describe('PrismaPublicSiteRepository', () => {
  const repository = new PrismaPublicSiteRepository();

  beforeEach(() => {
    vi.resetAllMocks();
    db.findFirst.mockResolvedValue(churchFixture);
    db.findUnique.mockResolvedValue(sedeFixture);
    db.findMany.mockResolvedValue([sedeFixture]);
  });

  it('lee la identidad real de ChurchSettings', async () => {
    await expect(repository.findChurch()).resolves.toEqual(churchFixture);
    expect(db.findFirst).toHaveBeenCalledWith({
      orderBy: { createdAt: 'asc' },
      select: expect.objectContaining({
        name: true,
        contactEmail: true,
        phone: true,
        logoKey: true,
      }),
    });
  });

  it('busca una sede por slug sin mezclar otras', async () => {
    await expect(repository.findBySlug(sedeFixture.slug)).resolves.toEqual(sedeFixture);
    expect(db.findUnique).toHaveBeenCalledWith({
      where: { slug: sedeFixture.slug },
      select: expect.objectContaining({ name: true, pastorName: true, logoKey: true }),
    });
  });

  it('lista sedes reales para los enlaces públicos', async () => {
    await expect(repository.listSedes()).resolves.toEqual([sedeFixture]);
    expect(db.findMany).toHaveBeenCalledWith({
      orderBy: { createdAt: 'asc' },
      select: expect.objectContaining({ name: true, slug: true, pastorName: true, logoKey: true }),
    });
  });
});
