import { describe, expect, it } from 'vitest';
import { makePublishedSermon, makePublicRepository } from '../../__tests__/fixtures';
import type { PublicSiteRepository } from '@/features/site/data/public-site-repository';
import { getPublishedSermon, getPublishedSermonForSedeSlug } from '../get-published-sermon';

const sermon = makePublishedSermon({ sedeId: 'sede-1' });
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

describe('getPublishedSermon', () => {
  it('devuelve la prédica publicada del ámbito y null para otros', async () => {
    const repository = makePublicRepository([sermon]);

    await expect(getPublishedSermon(sermon.slug, 'sede-1', repository)).resolves.toEqual(sermon);
    await expect(getPublishedSermon(sermon.slug, null, repository)).resolves.toBeNull();
    await expect(getPublishedSermon('otra', 'sede-1', repository)).resolves.toBeNull();
  });

  it('resuelve sede y prédica juntas sin mezclar ámbitos', async () => {
    const repository = makePublicRepository([sermon]);

    await expect(
      getPublishedSermonForSedeSlug('templo', sermon.slug, { sites, sermons: repository }),
    ).resolves.toMatchObject({ sede: { slug: 'templo' }, sermon: { slug: sermon.slug } });

    await expect(
      getPublishedSermonForSedeSlug('templo', 'otra', { sites, sermons: repository }),
    ).resolves.toBeNull();
    await expect(
      getPublishedSermonForSedeSlug('inexistente', sermon.slug, { sites, sermons: repository }),
    ).resolves.toBeNull();
  });
});
