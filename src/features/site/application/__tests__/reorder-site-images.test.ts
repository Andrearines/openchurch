import { describe, expect, it } from 'vitest';
import { pastor, sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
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

    const result = await reorderSiteImages(superadmin, null, 'blog', ['b', 'a'], dependencies);

    expect(result).toEqual({ status: 'ok' });
    expect(images.reorderCalls).toEqual([{ slot: 'blog', ids: ['b', 'a'], scope: null }]);
    expect(images.rows.find((image) => image.id === 'a')?.position).toBe(1);
    expect(images.rows.find((image) => image.id === 'b')?.position).toBe(0);
    expect(images.rows.find((image) => image.id === 'c')?.position).toBe(0);
  });

  it('un ADMIN o PASTOR reordena solo las imágenes de su sede', async () => {
    const sedeRows = [
      makeImage({ id: 'sa', sedeId: 'sede-1', slot: 'blog', position: 0 }),
      makeImage({ id: 'sb', sedeId: 'sede-1', slot: 'blog', position: 1 }),
      makeImage({ id: 'ga', sedeId: null, slot: 'blog', position: 0 }),
    ];

    for (const user of [sedeAdmin, pastor]) {
      const { dependencies, images } = makeDependencies(sedeRows.map((row) => ({ ...row })));

      const result = await reorderSiteImages(user, 'sede-1', 'blog', ['sb', 'sa'], dependencies);

      expect(result).toEqual({ status: 'ok' });
      expect(images.reorderCalls).toEqual([
        { slot: 'blog', ids: ['sb', 'sa'], scope: 'sede-1' },
      ]);
      expect(images.rows.find((image) => image.id === 'sa')?.position).toBe(1);
      expect(images.rows.find((image) => image.id === 'sb')?.position).toBe(0);
      expect(images.rows.find((image) => image.id === 'ga')?.position).toBe(0);
    }
  });

  it('no acepta ids de otro ámbito en el orden', async () => {
    const mixedRows = [
      makeImage({ id: 'sa', sedeId: 'sede-1', slot: 'blog', position: 0 }),
      makeImage({ id: 'ga', sedeId: null, slot: 'blog', position: 0 }),
    ];
    const { dependencies, images } = makeDependencies(mixedRows);

    const result = await reorderSiteImages(sedeAdmin, 'sede-1', 'blog', ['ga', 'sa'], dependencies);

    expect(result.status).toBe('invalid');
    expect(images.reorderCalls).toEqual([]);
  });

  it.each<[string, string, string[]]>([
    ['slot desconocido', 'inventado', ['a', 'b']],
    ['longitud distinta', 'blog', ['a']],
    ['repetidos', 'blog', ['a', 'a']],
    ['id de otro slot', 'blog', ['a', 'c']],
  ])('rechaza %s sin reordenar', async (_name, slot, ids) => {
    const { dependencies, images } = makeDependencies(rows);

    const result = await reorderSiteImages(superadmin, null, slot, ids, dependencies);

    expect(result.status).toBe('invalid');
    expect(images.reorderCalls).toEqual([]);
  });

  it('devuelve error recuperable si falla la transacción', async () => {
    const { dependencies, images } = makeDependencies(rows);
    images.failReorder = true;

    await expect(
      reorderSiteImages(superadmin, null, 'blog', ['b', 'a'], dependencies),
    ).resolves.toMatchObject({
      status: 'invalid',
      error: expect.stringMatching(/No se pudo actualizar el orden/),
    });
  });

  it.each([
    ['pastor en global', pastor, null],
    ['pastor en otra sede', pastor, 'sede-2'],
    ['admin en global', sedeAdmin, null],
    ['admin en otra sede', sedeAdmin, 'sede-2'],
    ['viewer en su sede', viewer, 'sede-1'],
    ['sin usuario', null, 'sede-1'],
  ])('rechaza %s sin reordenar', async (_name, user, scope) => {
    const { dependencies, images } = makeDependencies(rows);

    const result = await reorderSiteImages(user, scope, 'blog', ['b', 'a'], dependencies);

    expect(result).toMatchObject({ status: 'forbidden' });
    expect(images.reorderCalls).toEqual([]);
  });
});
