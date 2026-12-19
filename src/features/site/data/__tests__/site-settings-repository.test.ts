import { beforeEach, describe, expect, it, vi } from 'vitest';
import { settingsFixture } from '../../__tests__/fixtures';

const db = vi.hoisted(() => ({ findFirst: vi.fn(), update: vi.fn() }));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    churchSettings: { findFirst: db.findFirst, update: db.update },
  },
}));

import { PrismaSiteSettingsRepository } from '../site-settings-repository';

describe('PrismaSiteSettingsRepository', () => {
  const repository = new PrismaSiteSettingsRepository();

  beforeEach(() => {
    vi.resetAllMocks();
    db.findFirst.mockResolvedValue({ ...settingsFixture, id: 'church-1' });
    db.update.mockResolvedValue(settingsFixture);
  });

  it('lee la configuración real de la iglesia', async () => {
    await expect(repository.find()).resolves.toMatchObject(settingsFixture);
    expect(db.findFirst).toHaveBeenCalledWith({ orderBy: { createdAt: 'asc' } });
  });

  it('escribe el id encontrado y todos los campos editables', async () => {
    await repository.update(settingsFixture);

    expect(db.findFirst).toHaveBeenCalledWith({
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    expect(db.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'church-1' },
        data: expect.objectContaining({
          name: settingsFixture.name,
          contactEmail: settingsFixture.contactEmail,
          currency: settingsFixture.currency,
          logoKey: settingsFixture.logoKey,
        }),
      }),
    );
  });

  it('falla si no hay configuración que actualizar', async () => {
    db.findFirst.mockResolvedValue(null);
    await expect(repository.update(settingsFixture)).rejects.toThrow(/configuración/i);
    expect(db.update).not.toHaveBeenCalled();
  });
});
