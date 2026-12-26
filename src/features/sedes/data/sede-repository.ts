import { prisma } from '@/lib/db/prisma-client';
import { Prisma, type PrismaClient } from '@prisma/client';
import type { Sede, SedeWriteData } from '../domain/sede';

type SedeClient = PrismaClient | Prisma.TransactionClient;

export type SedeDeleteOutcome = 'deleted' | 'hasDependencies' | 'notfound';

export interface SedeRepository {
  list(scope?: string | null): Promise<Sede[]>;
  findBySlug(slug: string): Promise<Sede | null>;
  findById(id: string): Promise<Sede | null>;
  create(data: SedeWriteData): Promise<Sede>;
  update(id: string, data: SedeWriteData): Promise<Sede>;
  clearMain(): Promise<void>;
  deleteEligible(id: string): Promise<SedeDeleteOutcome>;
  transaction<T>(callback: (repository: SedeRepository) => Promise<T>): Promise<T>;
}

export class PrismaSedeRepository implements SedeRepository {
  constructor(private readonly client: SedeClient = prisma) {}

  async list(scope?: string | null): Promise<Sede[]> {
    return this.client.sede.findMany({
      where: scope ? { id: scope } : undefined,
      orderBy: { createdAt: 'asc' },
    });
  }

  async findBySlug(slug: string): Promise<Sede | null> {
    return this.client.sede.findUnique({ where: { slug } });
  }

  async findById(id: string): Promise<Sede | null> {
    return this.client.sede.findUnique({ where: { id } });
  }

  async create(data: SedeWriteData): Promise<Sede> {
    return this.client.sede.create({ data });
  }

  async update(id: string, data: SedeWriteData): Promise<Sede> {
    return this.client.sede.update({ where: { id }, data });
  }

  async clearMain(): Promise<void> {
    await this.client.sede.updateMany({ where: { isMain: true }, data: { isMain: false } });
  }

  async deleteEligible(id: string): Promise<SedeDeleteOutcome> {
    return prisma.$transaction(async (tx) => {
      const target = await tx.sede.findUnique({ where: { id } });
      if (!target) return 'notfound';

      const dependencies = [
        await tx.user.count({ where: { sedeId: id } }),
        await tx.invitation.count({ where: { sedeId: id } }),
        await tx.post.count({ where: { sedeId: id } }),
        await tx.sermon.count({ where: { sedeId: id } }),
        await tx.event.count({ where: { sedes: { some: { id } } } }),
        await tx.project.count({ where: { sedeId: id } }),
        await tx.bankAccount.count({ where: { sedeId: id } }),
        await tx.donation.count({ where: { sedeId: id } }),
        await tx.siteImage.count({ where: { sedeId: id } }),
      ];
      if (dependencies.some((count) => count > 0)) return 'hasDependencies';

      const deleted = await tx.sede.deleteMany({ where: { id } });
      if (deleted.count !== 1) return 'notfound';

      if (target.isMain) {
        const replacement = await tx.sede.findFirst({
          where: { id: { not: id } },
          orderBy: { createdAt: 'asc' },
        });
        if (replacement) {
          await tx.sede.update({
            where: { id: replacement.id },
            data: { isMain: true },
          });
        }
      }

      return 'deleted';
    });
  }

  async transaction<T>(callback: (repository: SedeRepository) => Promise<T>): Promise<T> {
    return prisma.$transaction((tx) => callback(new PrismaSedeRepository(tx)));
  }
}
