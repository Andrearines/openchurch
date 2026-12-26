import { prisma } from '@/lib/db/prisma-client';
import type { Donation, DonationStatus, DonationWriteData } from '../domain/donation';

export interface ConfirmResult {
  updated: boolean;
  donation: Donation | null;
}

export interface DonationRepository {
  list(scope: string | null, status?: DonationStatus): Promise<Donation[]>;
  findById(id: string, scope: string | null): Promise<Donation | null>;
  create(data: DonationWriteData): Promise<Donation>;
  confirm(
    id: string,
    scope: string | null,
    confirmedById: string,
    confirmedAt: Date,
  ): Promise<ConfirmResult>;
  deletePending(id: string, sedeId: string): Promise<boolean>;
}

export class PrismaDonationRepository implements DonationRepository {
  async list(scope: string | null, status?: DonationStatus): Promise<Donation[]> {
    return prisma.donation.findMany({
      where: {
        ...(scope === null ? {} : { sedeId: scope }),
        ...(status ? { status } : {}),
      },
      orderBy: { declaredAt: 'desc' },
    });
  }

  async findById(id: string, scope: string | null): Promise<Donation | null> {
    return prisma.donation.findFirst({
      where: { id, ...(scope === null ? {} : { sedeId: scope }) },
    });
  }

  async create(data: DonationWriteData): Promise<Donation> {
    return prisma.donation.create({ data });
  }

  async confirm(
    id: string,
    scope: string | null,
    confirmedById: string,
    confirmedAt: Date,
  ): Promise<ConfirmResult> {
    const result = await prisma.donation.updateMany({
      where: {
        id,
        ...(scope === null ? {} : { sedeId: scope }),
        status: 'pending',
      },
      data: { status: 'confirmed', confirmedById, confirmedAt },
    });

    return {
      updated: result.count === 1,
      donation: await this.findById(id, scope),
    };
  }

  async deletePending(id: string, sedeId: string): Promise<boolean> {
    const result = await prisma.donation.deleteMany({
      where: { id, sedeId, status: 'pending' },
    });
    return result.count === 1;
  }
}
