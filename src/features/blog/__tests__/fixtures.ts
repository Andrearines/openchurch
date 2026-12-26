import type { PublicPostRepository, PublishedPost } from '../data/public-post-repository';
import type { PostRepository } from '../data/post-repository';
import type { Post, PostWriteData } from '../domain/post';

export const NOW = new Date('2026-12-18T12:00:00.000Z');

export function makePost(overrides: Partial<Post> = {}): Post {
  return {
    id: 'post-1',
    slug: 'articulo-uno',
    title: 'Artículo uno',
    excerpt: 'Un resumen',
    body: 'Primer párrafo.\n\nSegundo párrafo.',
    coverKey: null,
    coverMime: null,
    coverSize: null,
    sedeId: 'sede-1',
    authorId: 'user-1',
    status: 'draft',
    publishedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

export function makeRepository(initial: Post[] = []) {
  const rows: Post[] = initial.map((row) => ({ ...row }));
  const repository: PostRepository = {
    list: async (scope) => rows.filter((row) => row.sedeId === scope).map((row) => ({ ...row })),
    findById: async (id, scope) =>
      rows.find((row) => row.id === id && row.sedeId === scope) ?? null,
    findBySlug: async (slug, scope) =>
      rows.find((row) => row.slug === slug && row.sedeId === scope) ?? null,
    create: async (data: PostWriteData) => {
      const row: Post = {
        ...data,
        id: `post-${rows.length + 1}`,
        status: 'draft',
        publishedAt: null,
        createdAt: NOW,
        updatedAt: NOW,
      };
      rows.push(row);
      return { ...row };
    },
    update: async (id, data, scope) => {
      const index = rows.findIndex((row) => row.id === id && row.sedeId === scope);
      if (index < 0) return null;
      rows[index] = { ...rows[index], ...data };
      return { ...rows[index] };
    },
    publish: async (id, scope, publishedAt) => {
      const index = rows.findIndex(
        (row) => row.id === id && row.sedeId === scope && row.status === 'draft',
      );
      if (index < 0) return null;
      rows[index] = { ...rows[index], status: 'published', publishedAt };
      return { ...rows[index] };
    },
    delete: async (id, scope) => {
      const index = rows.findIndex((row) => row.id === id && row.sedeId === scope);
      if (index < 0) return null;
      const [removed] = rows.splice(index, 1);
      return { ...removed };
    },
  };
  return { rows, repository };
}

export function makePublishedPost(overrides: Partial<PublishedPost> = {}): PublishedPost {
  return {
    ...makePost({
      status: 'published',
      publishedAt: NOW,
      title: 'Artículo publicado',
      slug: 'articulo-publicado',
      authorId: 'user-1',
    }),
    authorName: 'Ana Pérez',
    ...overrides,
  };
}

export function makePublicRepository(posts: PublishedPost[] = []) {
  const repository: PublicPostRepository = {
    listPublished: async (scope) => posts.filter((post) => post.sedeId === scope),
    findPublishedBySlug: async (slug, scope) =>
      posts.find((post) => post.slug === slug && post.sedeId === scope) ?? null,
  };
  return repository;
}

export const postInput = {
  title: 'Nuevo artículo',
  slug: 'Nuevo Artículo!',
  excerpt: 'Resumen del artículo',
  body: 'Un párrafo.\n\nOtro párrafo.',
};
