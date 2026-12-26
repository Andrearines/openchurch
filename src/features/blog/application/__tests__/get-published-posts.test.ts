import { describe, expect, it } from 'vitest';
import { makePublishedPost, makePublicRepository } from '../../__tests__/fixtures';
import type { PublicSiteRepository } from '@/features/site/data/public-site-repository';
import { getPublishedPosts, getPublishedPostsForSedeSlug } from '../get-published-posts';

const globalPost = makePublishedPost({ id: 'p-global', sedeId: null, slug: 'global' });
const sedePost = makePublishedPost({ id: 'p-sede', sedeId: 'sede-1', slug: 'sede-uno' });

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

describe('getPublishedPosts', () => {
  it('devuelve solo los artículos publicados del ámbito', async () => {
    const repository = makePublicRepository([globalPost, sedePost]);

    await expect(getPublishedPosts(null, repository)).resolves.toEqual([globalPost]);
    await expect(getPublishedPosts('sede-1', repository)).resolves.toEqual([sedePost]);
    await expect(getPublishedPosts('sede-2', repository)).resolves.toEqual([]);
  });

  it('resuelve el slug de sede y lista solo sus artículos', async () => {
    const repository = makePublicRepository([globalPost, sedePost]);

    await expect(
      getPublishedPostsForSedeSlug('templo', { sites, posts: repository }),
    ).resolves.toMatchObject({ sede: { slug: 'templo' }, posts: [sedePost] });

    await expect(
      getPublishedPostsForSedeSlug('inexistente', { sites, posts: repository }),
    ).resolves.toBeNull();
  });
});
