import { describe, expect, it, vi } from 'vitest';
import { pastor, sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import { makeDependencies, makeImage } from './site-image-fakes';
import { deleteSiteImage } from '../delete-site-image';

describe('deleteSiteImage', () => {
  it('retira primero la referencia y después el objeto', async () => {
    const { dependencies, images, storage } = makeDependencies([makeImage()]);
    await storage.put('site/abc.png', new Uint8Array(8), 'image/png');
    const calls: string[] = [];
    const removeReferenceFromDb = images.delete.bind(images);
    const removeObject = storage.delete.bind(storage);
    const removeReference = vi.spyOn(images, 'delete').mockImplementation(async (id, scope) => {
      calls.push('bd');
      return removeReferenceFromDb(id, scope);
    });
    vi.spyOn(storage, 'delete').mockImplementation(async (key) => {
      calls.push('storage');
      await removeObject(key);
    });

    const result = await deleteSiteImage(superadmin, null, 'img-1', dependencies);

    expect(result).toEqual({ status: 'ok', objectKey: 'site/abc.png' });
    expect(images.rows).toEqual([]);
    expect(storage.objects.has('site/abc.png')).toBe(false);
    expect(calls).toEqual(['bd', 'storage']);
    expect(removeReference).toHaveBeenCalledWith('img-1', null);
  });

  it('un ADMIN o PASTOR retira una imagen de su propia sede', async () => {
    for (const user of [sedeAdmin, pastor]) {
      const { dependencies, images, storage } = makeDependencies([
        makeImage({ id: 'img-sede', sedeId: 'sede-1' }),
      ]);
      await storage.put('site/abc.png', new Uint8Array(8), 'image/png');

      const result = await deleteSiteImage(user, 'sede-1', 'img-sede', dependencies);

      expect(result).toEqual({ status: 'ok', objectKey: 'site/abc.png' });
      expect(images.rows).toEqual([]);
      expect(storage.objects.has('site/abc.png')).toBe(false);
    }
  });

  it('no retira ni borra el objeto de una imagen de otro ámbito', async () => {
    const { dependencies, images, storage } = makeDependencies([
      makeImage({ id: 'img-global', sedeId: null }),
      makeImage({ id: 'img-otra', sedeId: 'sede-2' }),
    ]);
    await storage.put('site/abc.png', new Uint8Array(8), 'image/png');

    await expect(
      deleteSiteImage(sedeAdmin, 'sede-1', 'img-global', dependencies),
    ).resolves.toMatchObject({ status: 'notfound' });
    await expect(
      deleteSiteImage(sedeAdmin, 'sede-1', 'img-otra', dependencies),
    ).resolves.toMatchObject({ status: 'notfound' });
    expect(images.rows).toHaveLength(2);
    expect(storage.deletedKeys).toEqual([]);
  });

  it('sigue sin referencia pública aunque el borrado físico falle', async () => {
    const { dependencies, images, storage } = makeDependencies([makeImage()]);
    await storage.put('site/abc.png', new Uint8Array(8), 'image/png');
    vi.spyOn(storage, 'delete').mockRejectedValue(new Error('RustFS caído'));

    const result = await deleteSiteImage(superadmin, null, 'img-1', dependencies);

    expect(result).toEqual({ status: 'ok', objectKey: 'site/abc.png' });
    expect(images.rows).toEqual([]);
  });

  it('no borra el objeto si falla la BD', async () => {
    const { dependencies, images, storage } = makeDependencies([makeImage()]);
    images.failDelete = true;
    await storage.put('site/abc.png', new Uint8Array(8), 'image/png');

    const result = await deleteSiteImage(superadmin, null, 'img-1', dependencies);

    expect(result).toMatchObject({ status: 'invalid', error: expect.stringMatching(/No se pudo retirar/) });
    expect(storage.deletedKeys).toEqual([]);
    expect(storage.objects.has('site/abc.png')).toBe(true);
  });

  it('informa si la imagen ya no existe', async () => {
    const { dependencies } = makeDependencies();

    await expect(deleteSiteImage(superadmin, null, 'ausente', dependencies)).resolves.toMatchObject({
      status: 'notfound',
    });
  });

  it.each([
    ['pastor en global', pastor, null],
    ['pastor en otra sede', pastor, 'sede-2'],
    ['admin en global', sedeAdmin, null],
    ['admin en otra sede', sedeAdmin, 'sede-2'],
    ['viewer en su sede', viewer, 'sede-1'],
    ['sin usuario', null, 'sede-1'],
  ])('rechaza %s sin borrar nada', async (_name, user, scope) => {
    const { dependencies, images, storage } = makeDependencies([makeImage()]);
    await storage.put('site/abc.png', new Uint8Array(8), 'image/png');

    const result = await deleteSiteImage(user, scope, 'img-1', dependencies);

    expect(result).toMatchObject({ status: 'forbidden' });
    expect(images.rows).toHaveLength(1);
    expect(storage.deletedKeys).toEqual([]);
  });
});
