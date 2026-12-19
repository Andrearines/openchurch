import { describe, expect, it, vi } from 'vitest';
import { pastor, superadmin } from '@/features/users/__tests__/fixtures';
import { makeDependencies, makeImage } from './site-image-fakes';
import { deleteSiteImage } from '../delete-site-image';

describe('deleteSiteImage', () => {
  it('retira primero la referencia y después el objeto', async () => {
    const { dependencies, images, storage } = makeDependencies([makeImage()]);
    await storage.put('site/abc.png', new Uint8Array(8), 'image/png');
    const calls: string[] = [];
    const removeReferenceFromDb = images.delete.bind(images);
    const removeObject = storage.delete.bind(storage);
    const removeReference = vi.spyOn(images, 'delete').mockImplementation(async (id) => {
      calls.push('bd');
      return removeReferenceFromDb(id);
    });
    vi.spyOn(storage, 'delete').mockImplementation(async (key) => {
      calls.push('storage');
      await removeObject(key);
    });

    const result = await deleteSiteImage(superadmin, 'img-1', dependencies);

    expect(result).toEqual({ status: 'ok', objectKey: 'site/abc.png' });
    expect(images.rows).toEqual([]);
    expect(storage.objects.has('site/abc.png')).toBe(false);
    expect(calls).toEqual(['bd', 'storage']);
    expect(removeReference).toHaveBeenCalledWith('img-1');
  });

  it('sigue sin referencia pública aunque el borrado físico falle', async () => {
    const { dependencies, images, storage } = makeDependencies([makeImage()]);
    await storage.put('site/abc.png', new Uint8Array(8), 'image/png');
    vi.spyOn(storage, 'delete').mockRejectedValue(new Error('RustFS caído'));

    const result = await deleteSiteImage(superadmin, 'img-1', dependencies);

    expect(result).toEqual({ status: 'ok', objectKey: 'site/abc.png' });
    expect(images.rows).toEqual([]);
  });

  it('no borra el objeto si falla la BD', async () => {
    const { dependencies, images, storage } = makeDependencies([makeImage()]);
    images.failDelete = true;
    await storage.put('site/abc.png', new Uint8Array(8), 'image/png');

    const result = await deleteSiteImage(superadmin, 'img-1', dependencies);

    expect(result).toMatchObject({ status: 'invalid', error: expect.stringMatching(/No se pudo retirar/) });
    expect(storage.deletedKeys).toEqual([]);
    expect(storage.objects.has('site/abc.png')).toBe(true);
  });

  it('informa si la imagen ya no existe', async () => {
    const { dependencies } = makeDependencies();

    await expect(deleteSiteImage(superadmin, 'ausente', dependencies)).resolves.toMatchObject({
      status: 'notfound',
    });
  });

  it.each([[pastor], [null]])('rechaza al usuario %s sin borrar nada', async (user) => {
    const { dependencies, images, storage } = makeDependencies([makeImage()]);
    await storage.put('site/abc.png', new Uint8Array(8), 'image/png');

    const result = await deleteSiteImage(user, 'img-1', dependencies);

    expect(result).toMatchObject({ status: 'forbidden' });
    expect(images.rows).toHaveLength(1);
    expect(storage.deletedKeys).toEqual([]);
  });
});
