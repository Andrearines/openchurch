import { describe, expect, it } from 'vitest';
import { churchFixture, makeRepository, sedeFixture } from '../../__tests__/fixtures';
import { getPublicSiteForSede } from '../get-public-site';

describe('getPublicSiteForSede', () => {
  it('devuelve solo la sede pedida y el contacto de la iglesia', async () => {
    const site = await getPublicSiteForSede(
      sedeFixture.slug,
      makeRepository(churchFixture, [
        sedeFixture,
        { ...sedeFixture, id: 'sede-2', slug: 'otra', name: 'Otra Sede' },
      ]),
    );

    expect(site).toMatchObject({
      sede: { name: 'Templo Principal', slug: sedeFixture.slug, pastorName: sedeFixture.pastorName },
      churchName: 'Iglesia Gracia',
      contactEmail: 'hola@gracia.org',
    });
  });

  it('devuelve null para un slug inexistente', async () => {
    await expect(
      getPublicSiteForSede('no-existe', makeRepository()),
    ).resolves.toBeNull();
  });

  it('devuelve null si no hay iglesia configurada', async () => {
    await expect(
      getPublicSiteForSede(sedeFixture.slug, makeRepository(null)),
    ).resolves.toBeNull();
  });
});
