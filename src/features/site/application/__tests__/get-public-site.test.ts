import { describe, expect, it } from 'vitest';
import { churchFixture, makeRepository, sedeFixture } from '../../__tests__/fixtures';
import { getPublicSite } from '../get-public-site';

describe('getPublicSite', () => {
  it('compone identidad y sedes reales', async () => {
    const site = await getPublicSite(makeRepository());

    expect(site).toMatchObject({ ...churchFixture, sedes: [sedeFixture] });
  });

  it('devuelve null si aún no hay iglesia configurada', async () => {
    const repository = {
      findChurch: async () => null,
      findBySlug: async () => null,
      listSedes: async () => [],
    };

    await expect(getPublicSite(repository)).resolves.toBeNull();
  });

  it('acepta el estado vacío de sedes sin inventarlas', async () => {
    const site = await getPublicSite(makeRepository(churchFixture, []));
    expect(site?.sedes).toEqual([]);
  });
});
