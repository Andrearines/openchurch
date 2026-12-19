import { prisma } from '@/lib/db/prisma-client';

export const RECENT_DONATION_WINDOW_MS = 5 * 60 * 1000;

export interface DonationFingerprint {
  sedeId: string;
  donorName: string;
  amount: number;
  note: string | null;
}

export interface RecentDonationLookup {
  exists(fingerprint: DonationFingerprint, since: Date): Promise<boolean>;
}

export class PrismaRecentDonationLookup implements RecentDonationLookup {
  async exists(fingerprint: DonationFingerprint, since: Date): Promise<boolean> {
    const found = await prisma.donation.findFirst({
      where: {
        sedeId: fingerprint.sedeId,
        donorName: fingerprint.donorName,
        amount: fingerprint.amount,
        note: fingerprint.note,
        declaredAt: { gte: since },
      },
      select: { id: true },
    });
    return found !== null;
  }
}

export async function checkRecentDonation(
  fingerprint: DonationFingerprint,
  dependencies: { lookup: RecentDonationLookup } = { lookup: new PrismaRecentDonationLookup() },
  now: Date = new Date(),
): Promise<boolean> {
  const since = new Date(now.getTime() - RECENT_DONATION_WINDOW_MS);
  return dependencies.lookup.exists(fingerprint, since);
}
