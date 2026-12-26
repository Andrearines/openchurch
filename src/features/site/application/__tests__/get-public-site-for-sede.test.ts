import { describe, expect, it } from 'vitest';
import { churchFixture, makeRepository, sedeFixture } from '../../__tests__/fixtures';
import { getPublicSiteForSede } from '../get-public-site';

describe('getPublicSiteForSede', () => {
  it('devuelve solo la sede pedida con nombre visible y contacto efectivos', async () => {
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
      siteName: 'Templo Principal',
      contactEmail: 'hola@gracia.org',
      phone: churchFixture.phone,
    });
  });

  it('usa los textos propios de la sede cuando están definidos', async () => {
    const sedeConTextos = {
      ...sedeFixture,
      siteTitle: 'Comunidad del Norte',
      contactEmail: 'norte@gracia.org',
      phone: '+57 300 999 9999',
    };

    const site = await getPublicSiteForSede(
      sedeConTextos.slug,
      makeRepository(churchFixture, [sedeConTextos]),
    );

    expect(site).toMatchObject({
      siteName: 'Comunidad del Norte',
      churchName: 'Iglesia Gracia',
      contactEmail: 'norte@gracia.org',
      phone: '+57 300 999 9999',
    });
  });

  it('cae al contacto global y nombre de la sede si los campos están vacíos', async () => {
    const site = await getPublicSiteForSede(
      sedeFixture.slug,
      makeRepository(churchFixture, [
        { ...sedeFixture, siteTitle: '   ', contactEmail: '', phone: null },
      ]),
    );

    expect(site).toMatchObject({
      siteName: 'Templo Principal',
      contactEmail: 'hola@gracia.org',
      phone: churchFixture.phone,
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
