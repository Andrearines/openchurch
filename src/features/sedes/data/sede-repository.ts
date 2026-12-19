import { prisma } from '@/lib/db/prisma-client';
import { Prisma, type PrismaClient } from '@prisma/client';
import type { Sede, SedeWriteData } from '../domain/sede';

type SedeClient = PrismaClient | Prisma.TransactionClient;

export interface SedeRepository {
  list(scope?: string | null): Promise<Sede[]>;
  findBySlug(slug: string): Promise<Sede | null>;
  findById(id: string): Promise<Sede | null>;
  create(data: SedeWriteData): Promise<Sede>;
  update(id: string, data: SedeWriteData): Promise<Sede>;
  clearMain(): Promise<void>;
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

  async transaction<T>(callback: (repository: SedeRepository) => Promise<T>): Promise<T> {
    return prisma.$transaction((tx) => callback(new PrismaSedeRepository(tx)));
  }
}
