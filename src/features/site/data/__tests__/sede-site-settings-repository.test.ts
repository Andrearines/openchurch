import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  sedeFindUnique: vi.fn(),
  sedeUpdateMany: vi.fn(),
}));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    sede: {
      findUnique: db.sedeFindUnique,
      updateMany: db.sedeUpdateMany,
    },
  },
}));

import { PrismaSedeSiteSettingsRepository } from '../sede-site-settings-repository';

describe('PrismaSedeSiteSettingsRepository', () => {
  const repository = new PrismaSedeSiteSettingsRepository();

  beforeEach(() => {
    vi.resetAllMocks();
    db.sedeFindUnique.mockResolvedValue({
      id: 'sede-1',
      siteTitle: 'Comunidad del Norte',
      contactEmail: 'norte@gracia.org',
      phone: null,
    });
    db.sedeUpdateMany.mockResolvedValue({ count: 1 });
  });

  it('lee solo los textos de sitio de la sede pedida', async () => {
    await expect(repository.find('sede-1')).resolves.toEqual({
      sedeId: 'sede-1',
      siteTitle: 'Comunidad del Norte',
      contactEmail: 'norte@gracia.org',
      phone: null,
    });
    expect(db.sedeFindUnique).toHaveBeenCalledWith({
      where: { id: 'sede-1' },
      select: { id: true, siteTitle: true, contactEmail: true, phone: true },
    });
  });

  it('devuelve null si la sede no existe', async () => {
    db.sedeFindUnique.mockResolvedValue(null);
    await expect(repository.find('ausente')).resolves.toBeNull();
  });

  it('actualiza solo siteTitle, contactEmail y phone de esa sede', async () => {
    await repository.update('sede-1', {
      siteTitle: 'Comunidad del Norte',
      contactEmail: null,
      phone: '+57 300 123 4567',
    });

    expect(db.sedeUpdateMany).toHaveBeenCalledWith({
      where: { id: 'sede-1' },
      data: {
        siteTitle: 'Comunidad del Norte',
        contactEmail: null,
        phone: '+57 300 123 4567',
      },
    });
  });

  it('falla si la sede no existe o no se actualizó', async () => {
    db.sedeUpdateMany.mockResolvedValue({ count: 0 });
    await expect(
      repository.update('ausente', { siteTitle: null, contactEmail: null, phone: null }),
    ).rejects.toThrow(/sede/i);
  });
});
