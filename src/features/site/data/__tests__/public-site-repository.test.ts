import { beforeEach, describe, expect, it, vi } from 'vitest';
import { churchFixture, sedeFixture } from '../../__tests__/fixtures';

const db = vi.hoisted(() => ({
  findFirst: vi.fn(),
  findUnique: vi.fn(),
  findMany: vi.fn(),
  siteImageFindMany: vi.fn(),
}));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    churchSettings: { findFirst: db.findFirst },
    sede: { findUnique: db.findUnique, findMany: db.findMany },
    siteImage: { findMany: db.siteImageFindMany },
  },
}));

import { PrismaPublicSiteImageRepository, PrismaPublicSiteRepository } from '../public-site-repository';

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

describe('PrismaPublicSiteImageRepository', () => {
  const repository = new PrismaPublicSiteImageRepository();

  beforeEach(() => {
    vi.resetAllMocks();
    db.siteImageFindMany.mockResolvedValue([
      {
        id: 'img-1',
        slot: 'hero',
        objectKey: 'site/abc.webp',
        mime: 'image/webp',
        alt: 'Comunidad reunida',
        position: 0,
      },
      { id: 'img-2', slot: 'inventado', objectKey: 'site/otro.png', mime: 'image/png', alt: 'Otra', position: 1 },
    ]);
  });

  it('lee solo campos públicos con orden determinista y construye la URL', async () => {
    await expect(repository.list()).resolves.toEqual([
      {
        id: 'img-1',
        slot: 'hero',
        objectKey: 'site/abc.webp',
        mime: 'image/webp',
        alt: 'Comunidad reunida',
        position: 0,
        url: '/api/assets/site/abc.webp',
      },
    ]);
    expect(db.siteImageFindMany).toHaveBeenCalledWith({
      select: {
        id: true,
        slot: true,
        objectKey: true,
        mime: true,
        alt: true,
        position: true,
      },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });
  });

  it('devuelve una colección vacía si no hay imágenes', async () => {
    db.siteImageFindMany.mockResolvedValue([]);
    await expect(repository.list()).resolves.toEqual([]);
  });
});
