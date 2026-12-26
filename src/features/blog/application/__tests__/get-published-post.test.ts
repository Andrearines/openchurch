import { describe, expect, it } from 'vitest';
import { makePublishedPost, makePublicRepository } from '../../__tests__/fixtures';
import type { PublicSiteRepository } from '@/features/site/data/public-site-repository';
import { getPublishedPost, getPublishedPostForSedeSlug } from '../get-published-post';

const post = makePublishedPost({ sedeId: 'sede-1' });
const sites: PublicSiteRepository = {
  findChurch: async () => null,
  findBySlug: async (slug) =>
    slug === 'templo'
      ? {
          id: 'sede-1',
          name: 'Templo',
          slug: 'templo',
          location: null,
          city: null,
          address: null,
          pastorName: 'Ana',
          pastorEmail: 'ana@gracia.org',
          logoKey: null,
          siteTitle: null,
          contactEmail: null,
          phone: null,
        }
      : null,
  listSedes: async () => [],
};

describe('getPublishedPost', () => {
  it('devuelve el artículo publicado del ámbito y null para otros ámbitos', async () => {
    const repository = makePublicRepository([post]);

    await expect(getPublishedPost(post.slug, 'sede-1', repository)).resolves.toEqual(post);
    await expect(getPublishedPost(post.slug, null, repository)).resolves.toBeNull();
    await expect(getPublishedPost('otro', 'sede-1', repository)).resolves.toBeNull();
  });

  it('resuelve sede y artículo juntos, sin mezclar ámbitos', async () => {
    const repository = makePublicRepository([post]);

    await expect(
      getPublishedPostForSedeSlug('templo', post.slug, { sites, posts: repository }),
    ).resolves.toMatchObject({ sede: { slug: 'templo' }, post: { slug: post.slug } });

    await expect(
      getPublishedPostForSedeSlug('templo', 'otro', { sites, posts: repository }),
    ).resolves.toBeNull();
    await expect(
      getPublishedPostForSedeSlug('inexistente', post.slug, { sites, posts: repository }),
    ).resolves.toBeNull();
  });
});
