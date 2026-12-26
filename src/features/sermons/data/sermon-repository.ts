import { prisma } from '@/lib/db/prisma-client';
import type { Sermon } from '../domain/sermon';

export interface SermonWriteData {
  slug: string;
  title: string;
  summary: string;
  body: string;
  audioKey: string;
  audioMime: string;
  audioSizeBytes: number;
  coverKey: string | null;
  coverMime: string | null;
  coverSize: number | null;
  sedeId: string | null;
  authorId: string;
  preachedAt: Date;
  passage: string;
  speaker: string;
}

export interface SermonRepository {
  list(scope: string | null): Promise<Sermon[]>;
  findById(id: string, scope: string | null): Promise<Sermon | null>;
  findBySlug(slug: string, scope: string | null): Promise<Sermon | null>;
  create(data: SermonWriteData): Promise<Sermon>;
  update(id: string, data: SermonWriteData, scope: string | null): Promise<Sermon | null>;
  publish(id: string, scope: string | null, publishedAt: Date): Promise<Sermon | null>;
  delete(id: string, scope: string | null): Promise<Sermon | null>;
}

export class PrismaSermonRepository implements SermonRepository {
  async list(scope: string | null): Promise<Sermon[]> {
    return prisma.sermon.findMany({
      where: { sedeId: scope },
      orderBy: { preachedAt: 'desc' },
    });
  }

  async findById(id: string, scope: string | null): Promise<Sermon | null> {
    return prisma.sermon.findFirst({ where: { id, sedeId: scope } });
  }

  async findBySlug(slug: string, scope: string | null): Promise<Sermon | null> {
    return prisma.sermon.findFirst({ where: { slug, sedeId: scope } });
  }

  async create(data: SermonWriteData): Promise<Sermon> {
    return prisma.sermon.create({ data });
  }

  async update(
    id: string,
    data: SermonWriteData,
    scope: string | null,
  ): Promise<Sermon | null> {
    const existing = await this.findById(id, scope);
    if (!existing) return null;
    return prisma.sermon.update({ where: { id }, data });
  }

  async publish(id: string, scope: string | null, publishedAt: Date): Promise<Sermon | null> {
    const result = await prisma.sermon.updateMany({
      where: { id, sedeId: scope, status: 'draft' },
      data: { status: 'published', publishedAt },
    });
    if (result.count !== 1) return null;
    return this.findById(id, scope);
  }

  async delete(id: string, scope: string | null): Promise<Sermon | null> {
    const existing = await this.findById(id, scope);
    if (!existing) return null;
    const result = await prisma.sermon.deleteMany({ where: { id, sedeId: scope } });
    if (result.count !== 1) return null;
    return existing;
  }
}
