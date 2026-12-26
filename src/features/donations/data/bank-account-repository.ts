import { prisma } from '@/lib/db/prisma-client';
import type { Prisma, PrismaClient } from '@prisma/client';
import type { BankAccount, BankAccountFields } from '../domain/bank-account';

type Client = PrismaClient | Prisma.TransactionClient;

export type BankAccountDeleteOutcome = 'deleted' | 'hasDonations' | 'notfound';

export interface BankAccountRepository {
  list(sedeId: string): Promise<BankAccount[]>;
  listActive(sedeId: string): Promise<BankAccount[]>;
  findById(id: string, sedeId: string): Promise<BankAccount | null>;
  create(data: BankAccountFields): Promise<BankAccount>;
  update(id: string, data: BankAccountFields, sedeId: string): Promise<BankAccount | null>;
  setPrimary(id: string, sedeId: string): Promise<boolean>;
  setActive(id: string, active: boolean, sedeId: string): Promise<BankAccount | null>;
  deleteEligible(id: string, sedeId: string): Promise<BankAccountDeleteOutcome>;
}

export class PrismaBankAccountRepository implements BankAccountRepository {
  private readonly client: Client;

  constructor(client: Client = prisma) {
    this.client = client;
  }

  async list(sedeId: string): Promise<BankAccount[]> {
    return this.client.bankAccount.findMany({
      where: { sedeId },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });
  }

  async listActive(sedeId: string): Promise<BankAccount[]> {
    return this.client.bankAccount.findMany({
      where: { sedeId, active: true },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });
  }

  async findById(id: string, sedeId: string): Promise<BankAccount | null> {
    return this.client.bankAccount.findFirst({ where: { id, sedeId } });
  }

  private async clearPrimary(sedeId: string): Promise<void> {
    await this.client.bankAccount.updateMany({
      where: { sedeId, isPrimary: true },
      data: { isPrimary: false },
    });
  }

  async create(data: BankAccountFields): Promise<BankAccount> {
    if (!data.isPrimary) return this.client.bankAccount.create({ data });

    return prisma.$transaction(async (tx) => {
      const repository = new PrismaBankAccountRepository(tx);
      await repository.clearPrimary(data.sedeId);
      return tx.bankAccount.create({ data });
    });
  }

  async update(
    id: string,
    data: BankAccountFields,
    sedeId: string,
  ): Promise<BankAccount | null> {
    const current = await this.findById(id, sedeId);
    if (!current) return null;

    if (!data.isPrimary) return this.client.bankAccount.update({ where: { id }, data });

    return prisma.$transaction(async (tx) => {
      const repository = new PrismaBankAccountRepository(tx);
      await repository.clearPrimary(sedeId);
      return tx.bankAccount.update({ where: { id }, data });
    });
  }

  async setPrimary(id: string, sedeId: string): Promise<boolean> {
    return prisma.$transaction(async (tx) => {
      const account = await tx.bankAccount.findFirst({ where: { id, sedeId } });
      if (!account) return false;

      const repository = new PrismaBankAccountRepository(tx);
      await repository.clearPrimary(sedeId);
      await tx.bankAccount.update({ where: { id }, data: { isPrimary: true } });
      return true;
    });
  }

  async setActive(
    id: string,
    active: boolean,
    sedeId: string,
  ): Promise<BankAccount | null> {
    const current = await this.findById(id, sedeId);
    if (!current) return null;
    return this.client.bankAccount.update({ where: { id }, data: { active } });
  }

  async deleteEligible(id: string, sedeId: string): Promise<BankAccountDeleteOutcome> {
    return prisma.$transaction(async (tx) => {
      const account = await tx.bankAccount.findFirst({ where: { id, sedeId } });
      if (!account) return 'notfound';

      const donations = await tx.donation.count({ where: { bankAccountId: id } });
      if (donations > 0) return 'hasDonations';

      const deleted = await tx.bankAccount.deleteMany({ where: { id, sedeId } });
      if (deleted.count !== 1) return 'notfound';

      if (account.isPrimary) {
        const replacement = await tx.bankAccount.findFirst({
          where: { sedeId, id: { not: id } },
          orderBy: { createdAt: 'asc' },
        });
        if (replacement) {
          await tx.bankAccount.update({
            where: { id: replacement.id },
            data: { isPrimary: true },
          });
        }
      }

      return 'deleted';
    });
  }
}
