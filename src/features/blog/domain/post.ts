import { slugify } from '@/features/setup/domain/install-input';

export type PostStatus = 'draft' | 'published';

export interface Post {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  coverKey: string | null;
  coverMime: string | null;
  coverSize: number | null;
  sedeId: string | null;
  authorId: string;
  status: PostStatus;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PostWriteData {
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  coverKey: string | null;
  coverMime: string | null;
  coverSize: number | null;
  sedeId: string | null;
  authorId: string;
}

export interface PostInput {
  title: string;
  slug: string;
  excerpt: string;
  body: string;
}

export function postParagraphs(body: string): string[] {
  return body
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
}

export function postCoverUrl(post: Pick<Post, 'coverKey'>): string | null {
  return post.coverKey ? `/api/assets/${post.coverKey}` : null;
}

export function validatePostInput(
  input: PostInput,
): { fields: PostInput } | { error: string } {
  const fields = {
    title: input.title.trim(),
    slug: slugify(input.slug || input.title).toLowerCase(),
    excerpt: input.excerpt.trim(),
    body: input.body.trim(),
  };

  if (!fields.title) return { error: 'Escribe el título del artículo.' };
  if (!fields.slug) return { error: 'El identificador no es válido.' };
  if (!fields.body) return { error: 'Escribe el cuerpo del artículo.' };

  return { fields };
}
