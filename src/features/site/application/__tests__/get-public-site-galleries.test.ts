import { describe, expect, it, vi } from 'vitest';
import { SITE_IMAGE_SLOTS, type PublicSiteImage } from '../../domain/site-image';
import { getSiteImageGalleries } from '../get-public-site';

function image(overrides: Partial<PublicSiteImage> = {}): PublicSiteImage {
  return {
    id: 'img-1',
    slot: 'hero',
    objectKey: 'site/abc.png',
    mime: 'image/png',
    alt: 'Comunidad reunida',
    position: 0,
    url: '/api/assets/site/abc.png',
    ...overrides,
  };
}

describe('getSiteImageGalleries', () => {
  it('devuelve seis galerías vacías cuando no hay imágenes globales', async () => {
    const list = vi.fn(async () => []);
    const galleries = await getSiteImageGalleries(null, { list });

    expect(Object.keys(galleries)).toEqual(SITE_IMAGE_SLOTS);
    expect(SITE_IMAGE_SLOTS.every((slot) => galleries[slot].length === 0)).toBe(true);
    expect(list).toHaveBeenCalledTimes(1);
    expect(list).toHaveBeenCalledWith(null);
  });

  it('agrupa la colección global por slot y respeta el orden', async () => {
    const list = async () => [
      image({ id: 'segunda', slot: 'giving', position: 1, alt: 'Segunda' }),
      image({ id: 'primera', slot: 'giving', position: 0, alt: 'Primera' }),
      image({ id: 'hero', slot: 'hero' }),
    ];

    const galleries = await getSiteImageGalleries(null, { list });

    expect(galleries.giving.map((entry) => entry.alt)).toEqual(['Primera', 'Segunda']);
    expect(galleries.hero[0].url).toBe('/api/assets/site/abc.png');
    expect(galleries.blog).toEqual([]);
  });

  it('sin argumento de ámbito usa solo las imágenes globales', async () => {
    const list = vi.fn(async () => [image()]);

    const galleries = await getSiteImageGalleries(undefined, { list });

    expect(list).toHaveBeenCalledTimes(1);
    expect(list).toHaveBeenCalledWith(null);
    expect(galleries.hero[0].alt).toBe('Comunidad reunida');
  });

  it('con ámbito de sede usa la galería de la sede si tiene imágenes y la global por slot si está vacía', async () => {
    const list = vi.fn(async (scope: string | null) =>
      scope === 'sede-1'
        ? [image({ id: 'sede-hero', slot: 'hero', alt: 'Hero de sede' })]
        : [
            image({ id: 'global-hero', slot: 'hero', alt: 'Hero global' }),
            image({ id: 'global-events', slot: 'events', alt: 'Eventos globales' }),
          ],
    );

    const galleries = await getSiteImageGalleries('sede-1', { list });

    expect(list).toHaveBeenCalledTimes(2);
    expect(list).toHaveBeenCalledWith('sede-1');
    expect(list).toHaveBeenCalledWith(null);
    expect(galleries.hero.map((entry) => entry.id)).toEqual(['sede-hero']);
    expect(galleries.events.map((entry) => entry.id)).toEqual(['global-events']);
    expect(galleries.blog).toEqual([]);
    expect(galleries.giving).toEqual([]);
  });

  it('deja un slot vacío cuando ni la sede ni lo global tienen imágenes', async () => {
    const list = vi.fn(async () => []);

    const galleries = await getSiteImageGalleries('sede-1', { list });

    expect(SITE_IMAGE_SLOTS.every((slot) => galleries[slot].length === 0)).toBe(true);
  });
});
