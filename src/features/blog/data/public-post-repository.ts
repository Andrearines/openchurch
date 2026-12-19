import { prisma } from '@/lib/db/prisma-client';
import type { Post } from '../domain/post';

export type PublishedPost = Post & { authorName: string };

export interface PublicPostRepository {
  listPublished(scope: string | null): Promise<PublishedPost[]>;
  findPublishedBySlug(slug: string, scope: string | null): Promise<PublishedPost | null>;
}

const publishedSelect = {
  id: true,
  slug: true,
  title: true,
  excerpt: true,
  body: true,
  coverKey: true,
  coverMime: true,
  coverSize: true,
  sedeId: true,
  authorId: true,
  status: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  author: { select: { name: true } },
} as const;

type PublishedRow = Omit<Post, 'authorName'> & { author: { name: string } };

function toPublishedPost(row: PublishedRow): PublishedPost {
  const { author, ...post } = row;
  return { ...post, authorName: author.name };
}

export class PrismaPublicPostRepository implements PublicPostRepository {
  async listPublished(scope: string | null): Promise<PublishedPost[]> {
    const rows = await prisma.post.findMany({
      where: { status: 'published', sedeId: scope },
      orderBy: { publishedAt: 'desc' },
      select: publishedSelect,
    });
    return rows.map(toPublishedPost);
  }

  async findPublishedBySlug(
    slug: string,
    scope: string | null,
  ): Promise<PublishedPost | null> {
    const row = await prisma.post.findFirst({
      where: { slug, status: 'published', sedeId: scope },
      select: publishedSelect,
    });
    return row ? toPublishedPost(row) : null;
  }
}
