import { prisma } from '@/lib/db/prisma-client';
import type { Post, PostWriteData } from '../domain/post';

export interface PostRepository {
  list(scope: string | null): Promise<Post[]>;
  findById(id: string, scope: string | null): Promise<Post | null>;
  findBySlug(slug: string, scope: string | null): Promise<Post | null>;
  create(data: PostWriteData): Promise<Post>;
  update(id: string, data: PostWriteData, scope: string | null): Promise<Post | null>;
  publish(id: string, scope: string | null, publishedAt: Date): Promise<Post | null>;
  delete(id: string, scope: string | null): Promise<Post | null>;
}

export class PrismaPostRepository implements PostRepository {
  async list(scope: string | null): Promise<Post[]> {
    return prisma.post.findMany({
      where: { sedeId: scope },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string, scope: string | null): Promise<Post | null> {
    return prisma.post.findFirst({ where: { id, sedeId: scope } });
  }

  async findBySlug(slug: string, scope: string | null): Promise<Post | null> {
    return prisma.post.findFirst({ where: { slug, sedeId: scope } });
  }

  async create(data: PostWriteData): Promise<Post> {
    return prisma.post.create({ data });
  }

  async update(
    id: string,
    data: PostWriteData,
    scope: string | null,
  ): Promise<Post | null> {
    const existing = await this.findById(id, scope);
    if (!existing) return null;
    return prisma.post.update({ where: { id }, data });
  }

  async publish(id: string, scope: string | null, publishedAt: Date): Promise<Post | null> {
    const result = await prisma.post.updateMany({
      where: { id, sedeId: scope, status: 'draft' },
      data: { status: 'published', publishedAt },
    });
    if (result.count !== 1) return null;
    return this.findById(id, scope);
  }

  async delete(id: string, scope: string | null): Promise<Post | null> {
    const existing = await this.findById(id, scope);
    if (!existing) return null;
    const result = await prisma.post.deleteMany({ where: { id, sedeId: scope } });
    if (result.count !== 1) return null;
    return existing;
  }
}
