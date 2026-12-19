import { describe, expect, it } from 'vitest';
import { pastor, superadmin } from '@/features/users/__tests__/fixtures';
import { makeDependencies, makeImage } from './site-image-fakes';
import { reorderSiteImages } from '../reorder-site-images';

const rows = [
  makeImage({ id: 'a', slot: 'blog', position: 0 }),
  makeImage({ id: 'b', slot: 'blog', position: 1 }),
  makeImage({ id: 'c', slot: 'hero', position: 0 }),
];

describe('reorderSiteImages', () => {
  it('persiste el orden solicitado sin tocar otros slots', async () => {
    const { dependencies, images } = makeDependencies(rows);

    const result = await reorderSiteImages(superadmin, 'blog', ['b', 'a'], dependencies);

    expect(result).toEqual({ status: 'ok' });
    expect(images.reorderCalls).toEqual([{ slot: 'blog', ids: ['b', 'a'] }]);
    expect(images.rows.find((image) => image.id === 'a')?.position).toBe(1);
    expect(images.rows.find((image) => image.id === 'b')?.position).toBe(0);
    expect(images.rows.find((image) => image.id === 'c')?.position).toBe(0);
  });

  it.each<[string, string, string[]]>([
    ['slot desconocido', 'inventado', ['a', 'b']],
    ['longitud distinta', 'blog', ['a']],
    ['repetidos', 'blog', ['a', 'a']],
    ['id de otro slot', 'blog', ['a', 'c']],
  ])('rechaza %s sin reordenar', async (_name, slot, ids) => {
    const { dependencies, images } = makeDependencies(rows);

    const result = await reorderSiteImages(superadmin, slot, ids, dependencies);

    expect(result.status).toBe('invalid');
    expect(images.reorderCalls).toEqual([]);
  });

  it('devuelve error recuperable si falla la transacción', async () => {
    const { dependencies, images } = makeDependencies(rows);
    images.failReorder = true;

    await expect(reorderSiteImages(superadmin, 'blog', ['b', 'a'], dependencies)).resolves.toMatchObject({
      status: 'invalid',
      error: expect.stringMatching(/No se pudo actualizar el orden/),
    });
  });

  it.each([[pastor], [null]])('rechaza al usuario %s sin reordenar', async (user) => {
    const { dependencies, images } = makeDependencies(rows);

    const result = await reorderSiteImages(user, 'blog', ['b', 'a'], dependencies);

    expect(result).toMatchObject({ status: 'forbidden' });
    expect(images.reorderCalls).toEqual([]);
  });
});
