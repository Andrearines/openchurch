import { beforeEach, describe, expect, it, vi } from 'vitest';
import { churchFixture, sedeFixture, sedeUserFixture, superadminFixture } from '../../__tests__/fixtures';

const db = vi.hoisted(() => ({
  churchFindFirst: vi.fn(),
  sedeFindUnique: vi.fn(),
  sedeFindMany: vi.fn(),
  sedeCount: vi.fn(),
  userCount: vi.fn(),
  userFindMany: vi.fn(),
}));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    churchSettings: { findFirst: db.churchFindFirst },
    sede: { findUnique: db.sedeFindUnique, findMany: db.sedeFindMany, count: db.sedeCount },
    user: { count: db.userCount, findMany: db.userFindMany },
  },
}));

import { PrismaPanelSummaryRepository } from '../panel-summary-repository';

describe('PrismaPanelSummaryRepository', () => {
  const repository = new PrismaPanelSummaryRepository();

  beforeEach(() => {
    vi.resetAllMocks();
    db.churchFindFirst.mockResolvedValue(churchFixture);
    db.sedeFindUnique.mockResolvedValue(sedeFixture);
    db.sedeFindMany.mockResolvedValue([sedeFixture]);
    db.sedeCount.mockResolvedValue(1);
    db.userCount.mockResolvedValue(1);
    db.userFindMany.mockResolvedValue([superadminFixture]);
  });

  it('lee identidad, moneda, zona horaria y logo desde ChurchSettings', async () => {
    await expect(repository.findChurchSettings()).resolves.toEqual(churchFixture);
    expect(db.churchFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { createdAt: 'asc' },
        select: expect.objectContaining({
          name: true,
          currency: true,
          timezone: true,
          contactEmail: true,
          logoKey: true,
        }),
      }),
    );
  });

  it('resuelve la sede por slug y por id para acotar el panel', async () => {
    await expect(repository.findSedeBySlug(sedeFixture.slug)).resolves.toEqual(sedeFixture);
    expect(db.sedeFindUnique).toHaveBeenCalledWith({
      where: { slug: sedeFixture.slug },
      select: expect.objectContaining({ pastorName: true, pastorEmail: true, location: true }),
    });

    await expect(repository.findSedeById(sedeFixture.id)).resolves.toEqual(sedeFixture);
    expect(db.sedeFindUnique).toHaveBeenCalledWith({
      where: { id: sedeFixture.id },
      select: expect.objectContaining({ pastorName: true, pastorEmail: true, location: true }),
    });
  });

  it('lista todas las sedes para el listado y la sección del panel', async () => {
    await expect(repository.listSedes()).resolves.toEqual([sedeFixture]);
    expect(db.sedeFindMany).toHaveBeenCalledWith({
      orderBy: { createdAt: 'asc' },
      select: expect.objectContaining({ id: true, name: true, slug: true, location: true }),
    });
  });

  it('cuenta sedes y solo usuarios globales en el ámbito global', async () => {
    await expect(repository.countSedes()).resolves.toBe(1);
    expect(db.sedeCount).toHaveBeenCalledWith();

    await expect(repository.countUsers({ kind: 'global' })).resolves.toBe(1);
    expect(db.userCount).toHaveBeenCalledWith({ where: { sedeId: null } });
  });

  it('cuenta únicamente los usuarios de una sede en el ámbito por sede', async () => {
    await expect(
      repository.countUsers({ kind: 'sede', sedeId: sedeFixture.id }),
    ).resolves.toBe(1);
    expect(db.userCount).toHaveBeenCalledWith({ where: { sedeId: sedeFixture.id } });
  });

  it('filtra la lista de administradores según el ámbito', async () => {
    await expect(repository.findAdmins({ kind: 'global' })).resolves.toEqual([superadminFixture]);
    expect(db.userFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { sedeId: null } }),
    );

    db.userFindMany.mockResolvedValue([sedeUserFixture]);
    await expect(
      repository.findAdmins({ kind: 'sede', sedeId: sedeFixture.id }),
    ).resolves.toEqual([sedeUserFixture]);
    expect(db.userFindMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { sedeId: sedeFixture.id } }),
    );
  });
});
