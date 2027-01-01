import { describe, expect, it, vi } from 'vitest';
import {
  siteImageFileBytes,
  siteImageSignatureLength,
} from '../../__tests__/site-image-file-fixtures';
import { pastor, sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import { MAX_SITE_IMAGE_BYTES, type SiteImageFile, type SiteImageUploadInput } from '../../domain/site-image';
import { makeDependencies, makeImage } from './site-image-fakes';
import { uploadSiteImage } from '../upload-site-image';

function file(overrides: Partial<SiteImageFile> = {}): SiteImageFile {
  const mime = overrides.mime ?? 'image/png';
  const size = overrides.size ?? Math.max(8, siteImageSignatureLength(mime));
  const bytes = overrides.bytes ?? siteImageFileBytes(mime, size);
  return { fileName: 'foto.png', mime, size, bytes, ...overrides };
}

function input(overrides: Partial<SiteImageUploadInput> = {}): SiteImageUploadInput {
  return { file: file(), slot: 'hero', alt: '  Comunidad reunida  ', ...overrides };
}

describe('uploadSiteImage', () => {
  it('sube a site/<uuid>.<ext> y guarda clave, MIME, tamaño, slot, alt, orden y ámbito global', async () => {
    const { dependencies, images, storage } = makeDependencies([
      makeImage({ id: 'anterior', position: 0 }),
    ]);

    const result = await uploadSiteImage(superadmin, null, input(), dependencies);

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.image.objectKey).toMatch(/^site\/[0-9a-f-]{36}\.png$/);
    expect(images.createCalls).toEqual([
      {
        settingsId: 'church-1',
        sedeId: null,
        slot: 'hero',
        objectKey: result.image.objectKey,
        mime: 'image/png',
        size: 8,
        alt: 'Comunidad reunida',
        position: 1,
      },
    ]);
    await expect(storage.get(result.image.objectKey)).resolves.toMatchObject({
      contentType: 'image/png',
      body: input().file!.bytes,
    });
  });

  it('usa la extensión del MIME real admitido', async () => {
    const { dependencies, images } = makeDependencies();

    const result = await uploadSiteImage(
      superadmin,
      null,
      input({ file: file({ mime: 'image/webp' }), slot: 'giving' }),
      dependencies,
    );

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.image.objectKey).toMatch(/\.webp$/);
    expect(images.createCalls[0].slot).toBe('giving');
  });

  it('un ADMIN o PASTOR sube imágenes propias de su sede con sedeId del ámbito', async () => {
    for (const user of [sedeAdmin, pastor]) {
      const { dependencies, images } = makeDependencies();
      const result = await uploadSiteImage(user, 'sede-1', input(), dependencies);

      expect(result.status).toBe('ok');
      if (result.status !== 'ok') return;
      expect(images.createCalls[0]).toMatchObject({ sedeId: 'sede-1', position: 0 });
      expect(result.image.sedeId).toBe('sede-1');
    }
  });

  it('cuenta la posición solo con las imágenes del ámbito activo', async () => {
    const { dependencies, images } = makeDependencies([
      makeImage({ id: 'global-1', sedeId: null, position: 0 }),
      makeImage({ id: 'sede-1', sedeId: 'sede-1', position: 0 }),
      makeImage({ id: 'sede-b', sedeId: 'sede-2', position: 0 }),
    ]);

    const result = await uploadSiteImage(sedeAdmin, 'sede-1', input(), dependencies);

    expect(result.status).toBe('ok');
    expect(images.createCalls[0]).toMatchObject({ sedeId: 'sede-1', position: 1 });
  });

  const renamedSvg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');

  it.each<[string, SiteImageUploadInput, RegExp]>([
    ['sin archivo', input({ file: null }), /Selecciona una imagen/],
    ['archivo vacío', input({ file: file({ size: 0 }) }), /está vacío/],
    ['SVG', input({ file: file({ mime: 'image/svg+xml' }) }), /SVG/],
    [
      'MIME falso (SVG renombrado a PNG)',
      input({
        file: file({ mime: 'image/png', bytes: renamedSvg, size: renamedSvg.length }),
      }),
      /Formato no admitido/,
    ],
    ['MIME no admitido', input({ file: file({ mime: 'image/gif' }) }), /Formato no admitido/],
    ['más de 5 MB', input({ file: file({ size: MAX_SITE_IMAGE_BYTES + 1 }) }), /5 MB/],
    ['slot desconocido', input({ slot: 'inventado' }), /galería no existe/],
    ['alt vacío', input({ alt: '   ' }), /Describe la imagen/],
  ])('rechaza %s sin escribir en BD ni RustFS', async (_name, invalid, error) => {
    const { dependencies, images, storage } = makeDependencies();

    const result = await uploadSiteImage(superadmin, null, invalid, dependencies);

    expect(result).toMatchObject({ status: 'invalid', error: expect.stringMatching(error) });
    expect(images.createCalls).toEqual([]);
    expect(storage.objects.size).toBe(0);
  });

  it('no sube el objeto si no hay configuración asociada', async () => {
    const { dependencies, storage } = makeDependencies([], null);

    await expect(uploadSiteImage(superadmin, null, input(), dependencies)).resolves.toMatchObject({
      status: 'invalid',
      error: expect.stringMatching(/configuración/),
    });
    expect(storage.objects.size).toBe(0);
  });

  it('compensa borrando el objeto nuevo si falla la BD tras el put', async () => {
    const { dependencies, images, storage } = makeDependencies();
    images.failCreate = true;

    const result = await uploadSiteImage(superadmin, null, input(), dependencies);

    expect(result).toMatchObject({ status: 'invalid', error: expect.stringMatching(/No se pudo guardar/) });
    expect(storage.objects.size).toBe(0);
    expect(storage.deletedKeys).toHaveLength(1);
    expect(images.rows).toEqual([]);
  });

  it('devuelve error recuperable si falla el put y no escribe en BD', async () => {
    const { dependencies, images, storage } = makeDependencies();
    const put = vi.spyOn(storage, 'put').mockRejectedValue(new Error('RustFS caído'));

    const result = await uploadSiteImage(superadmin, null, input(), dependencies);

    expect(result).toMatchObject({ status: 'invalid', error: expect.stringMatching(/No se pudo subir/) });
    expect(put).toHaveBeenCalledTimes(1);
    expect(images.createCalls).toEqual([]);
  });

  it.each([[pastor], [null]])('rechaza al usuario %s en ámbito global sin escribir nada', async (user) => {
    const { dependencies, images, storage } = makeDependencies();

    const result = await uploadSiteImage(user, null, input(), dependencies);

    expect(result).toMatchObject({ status: 'forbidden', error: expect.stringMatching(/permiso/) });
    expect(images.createCalls).toEqual([]);
    expect(storage.objects.size).toBe(0);
  });

  it.each([
    ['otra sede', pastor, 'sede-2'],
    ['global con admin', sedeAdmin, null],
    ['global con pastor', pastor, null],
    ['su sede con viewer', viewer, 'sede-1'],
    ['sin usuario', null, 'sede-1'],
  ])('rechaza %s sin escribir nada', async (_name, user, scope) => {
    const { dependencies, images, storage } = makeDependencies();

    const result = await uploadSiteImage(user, scope, input(), dependencies);

    expect(result).toMatchObject({ status: 'forbidden', error: expect.stringMatching(/permiso/) });
    expect(images.createCalls).toEqual([]);
    expect(storage.objects.size).toBe(0);
  });
});
