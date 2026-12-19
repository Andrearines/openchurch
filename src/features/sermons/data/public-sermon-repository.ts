import { prisma } from '@/lib/db/prisma-client';
import type { Sermon } from '../domain/sermon';

export type PublishedSermon = Sermon;

export interface PublicSermonRepository {
  listPublished(scope: string | null): Promise<PublishedSermon[]>;
  findPublishedBySlug(slug: string, scope: string | null): Promise<PublishedSermon | null>;
}

const publishedSelect = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  body: true,
  audioKey: true,
  audioMime: true,
  audioSizeBytes: true,
  coverKey: true,
  coverMime: true,
  coverSize: true,
  sedeId: true,
  authorId: true,
  preachedAt: true,
  passage: true,
  speaker: true,
  status: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export class PrismaPublicSermonRepository implements PublicSermonRepository {
  async listPublished(scope: string | null): Promise<PublishedSermon[]> {
    return prisma.sermon.findMany({
      where: { status: 'published', sedeId: scope },
      orderBy: { preachedAt: 'desc' },
      select: publishedSelect,
    });
  }

  async findPublishedBySlug(
    slug: string,
    scope: string | null,
  ): Promise<PublishedSermon | null> {
    return prisma.sermon.findFirst({
      where: { slug, status: 'published', sedeId: scope },
      select: publishedSelect,
    });
  }
}
