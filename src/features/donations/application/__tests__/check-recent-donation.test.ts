import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ findFirst: vi.fn() }));

vi.mock('@/lib/db/prisma-client', () => ({ prisma: { donation: db } }));

import {
  checkRecentDonation,
  PrismaRecentDonationLookup,
  RECENT_DONATION_WINDOW_MS,
} from '../check-recent-donation';

const NOW = new Date('2026-12-19T12:00:00.000Z');
const fingerprint = {
  sedeId: 'sede-1',
  donorName: 'María Ruiz',
  amount: 25,
  note: 'Ofrenda dominical',
};

describe('checkRecentDonation', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('busca la combinación exacta dentro de los últimos 5 minutos', async () => {
    db.findFirst.mockResolvedValue({ id: 'donation-1' });

    await expect(
      checkRecentDonation(fingerprint, { lookup: new PrismaRecentDonationLookup() }, NOW),
    ).resolves.toBe(true);

    expect(db.findFirst).toHaveBeenCalledWith({
      where: {
        sedeId: 'sede-1',
        donorName: 'María Ruiz',
        amount: 25,
        note: 'Ofrenda dominical',
        declaredAt: {
          gte: new Date(NOW.getTime() - RECENT_DONATION_WINDOW_MS),
        },
      },
      select: { id: true },
    });
  });

  it('permite el envío si no hay coincidencia reciente', async () => {
    db.findFirst.mockResolvedValue(null);

    await expect(
      checkRecentDonation(fingerprint, { lookup: new PrismaRecentDonationLookup() }, NOW),
    ).resolves.toBe(false);
  });

  it('usa una ventana de exactamente 5 minutos', () => {
    expect(RECENT_DONATION_WINDOW_MS).toBe(300_000);
  });

  it('acepta nota nula en la combinación', async () => {
    db.findFirst.mockResolvedValue(null);
    await checkRecentDonation(
      { ...fingerprint, note: null },
      { lookup: new PrismaRecentDonationLookup() },
      NOW,
    );
    expect(db.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ note: null }) }),
    );
  });
});
