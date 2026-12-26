import { describe, expect, it } from 'vitest';
import { makePublishedSermon, makePublicRepository } from '../../__tests__/fixtures';
import type { PublicSiteRepository } from '@/features/site/data/public-site-repository';
import { getPublishedSermons, getPublishedSermonsForSedeSlug } from '../get-published-sermons';

const globalSermon = makePublishedSermon({ id: 's-global', sedeId: null, slug: 'global' });
const sedeSermon = makePublishedSermon({ id: 's-sede', sedeId: 'sede-1', slug: 'sede-uno' });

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

describe('getPublishedSermons', () => {
  it('devuelve solo las prédicas publicadas del ámbito', async () => {
    const repository = makePublicRepository([globalSermon, sedeSermon]);

    await expect(getPublishedSermons(null, repository)).resolves.toEqual([globalSermon]);
    await expect(getPublishedSermons('sede-1', repository)).resolves.toEqual([sedeSermon]);
    await expect(getPublishedSermons('sede-2', repository)).resolves.toEqual([]);
  });

  it('resuelve el slug de sede y lista solo sus prédicas', async () => {
    const repository = makePublicRepository([globalSermon, sedeSermon]);

    await expect(
      getPublishedSermonsForSedeSlug('templo', { sites, sermons: repository }),
    ).resolves.toMatchObject({ sede: { slug: 'templo' }, sermons: [sedeSermon] });

    await expect(
      getPublishedSermonsForSedeSlug('inexistente', { sites, sermons: repository }),
    ).resolves.toBeNull();
  });
});
