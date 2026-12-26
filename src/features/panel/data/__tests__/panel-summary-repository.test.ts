import { beforeEach, describe, expect, it, vi } from 'vitest';
import { churchFixture, sedeFixture, sedeUserFixture, superadminFixture } from '../../__tests__/fixtures';

const db = vi.hoisted(() => ({
  churchFindFirst: vi.fn(),
  sedeFindUnique: vi.fn(),
  sedeFindMany: vi.fn(),
  sedeCount: vi.fn(),
  userCount: vi.fn(),
  userFindMany: vi.fn(),
  postCount: vi.fn(),
  sermonCount: vi.fn(),
  eventCount: vi.fn(),
  projectCount: vi.fn(),
  donationFindMany: vi.fn(),
}));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    churchSettings: { findFirst: db.churchFindFirst },
    sede: { findUnique: db.sedeFindUnique, findMany: db.sedeFindMany, count: db.sedeCount },
    user: { count: db.userCount, findMany: db.userFindMany },
    post: { count: db.postCount },
    sermon: { count: db.sermonCount },
    event: { count: db.eventCount },
    project: { count: db.projectCount },
    donation: { findMany: db.donationFindMany },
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
    db.postCount.mockResolvedValue(2);
    db.sermonCount.mockResolvedValue(3);
    db.eventCount.mockResolvedValue(4);
    db.projectCount.mockResolvedValue(5);
    db.donationFindMany.mockResolvedValue([
      { amount: 30, confirmedAt: new Date('2026-12-05T15:00:00Z') },
    ]);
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

  it('cuenta publicaciones, prédicas y proyectos con el filtro de ámbito real', async () => {
    await expect(repository.countPosts({ kind: 'global' })).resolves.toBe(2);
    expect(db.postCount).toHaveBeenCalledWith({ where: { sedeId: null } });

    await expect(repository.countPosts({ kind: 'sede', sedeId: sedeFixture.id })).resolves.toBe(2);
    expect(db.postCount).toHaveBeenLastCalledWith({ where: { sedeId: sedeFixture.id } });

    await expect(repository.countSermons({ kind: 'global' })).resolves.toBe(3);
    expect(db.sermonCount).toHaveBeenCalledWith({ where: { sedeId: null } });

    await expect(repository.countSermons({ kind: 'sede', sedeId: sedeFixture.id })).resolves.toBe(3);
    expect(db.sermonCount).toHaveBeenLastCalledWith({ where: { sedeId: sedeFixture.id } });

    await expect(repository.countProjects({ kind: 'global' })).resolves.toBe(5);
    expect(db.projectCount).toHaveBeenCalledWith({ where: { sedeId: null } });

    await expect(
      repository.countProjects({ kind: 'sede', sedeId: sedeFixture.id }),
    ).resolves.toBe(5);
    expect(db.projectCount).toHaveBeenLastCalledWith({ where: { sedeId: sedeFixture.id } });
  });

  it('cuenta eventos globales sin sedes y eventos compartidos con una sede', async () => {
    await expect(repository.countEvents({ kind: 'global' })).resolves.toBe(4);
    expect(db.eventCount).toHaveBeenCalledWith({ where: { sedes: { none: {} } } });

    await expect(repository.countEvents({ kind: 'sede', sedeId: sedeFixture.id })).resolves.toBe(4);
    expect(db.eventCount).toHaveBeenLastCalledWith({
      where: { sedes: { some: { id: sedeFixture.id } } },
    });
  });

  it('lista solo donaciones confirmadas del ámbito con importe y fecha de confirmación', async () => {
    const donations = await repository.listConfirmedDonations({ kind: 'global' });
    expect(donations).toEqual([{ amount: 30, confirmedAt: new Date('2026-12-05T15:00:00Z') }]);
    expect(db.donationFindMany).toHaveBeenCalledWith({
      where: { status: 'confirmed' },
      select: { amount: true, confirmedAt: true },
    });

    await repository.listConfirmedDonations({ kind: 'sede', sedeId: sedeFixture.id });
    expect(db.donationFindMany).toHaveBeenLastCalledWith({
      where: { status: 'confirmed', sedeId: sedeFixture.id },
      select: { amount: true, confirmedAt: true },
    });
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
