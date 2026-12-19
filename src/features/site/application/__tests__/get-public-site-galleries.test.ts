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
  it('devuelve seis galerías vacías cuando no hay imágenes', async () => {
    const galleries = await getSiteImageGalleries({ list: async () => [] });

    expect(Object.keys(galleries)).toEqual(SITE_IMAGE_SLOTS);
    expect(SITE_IMAGE_SLOTS.every((slot) => galleries[slot].length === 0)).toBe(true);
  });

  it('agrupa la colección global por slot y respeta el orden', async () => {
    const list = async () => [
      image({ id: 'segunda', slot: 'giving', position: 1, alt: 'Segunda' }),
      image({ id: 'primera', slot: 'giving', position: 0, alt: 'Primera' }),
      image({ id: 'hero', slot: 'hero' }),
    ];

    const galleries = await getSiteImageGalleries({ list });

    expect(galleries.giving.map((entry) => entry.alt)).toEqual(['Primera', 'Segunda']);
    expect(galleries.hero[0].url).toBe('/api/assets/site/abc.png');
    expect(galleries.blog).toEqual([]);
  });

  it('lee la galería una sola vez desde su repositorio separado', async () => {
    const list = vi.fn(async () => [image()]);
    const repository = { list };

    const galleries = await getSiteImageGalleries(repository);

    expect(list).toHaveBeenCalledTimes(1);
    expect(galleries.hero[0].alt).toBe('Comunidad reunida');
    expect(repository).not.toHaveProperty('findChurch');
  });
});
