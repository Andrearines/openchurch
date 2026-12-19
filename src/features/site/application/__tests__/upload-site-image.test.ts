import { describe, expect, it, vi } from 'vitest';
import {
  siteImageFileBytes,
  siteImageSignatureLength,
} from '../../__tests__/site-image-file-fixtures';
import { pastor, superadmin } from '@/features/users/__tests__/fixtures';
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
  it('sube a site/<uuid>.<ext> y guarda clave, MIME, tamaño, slot, alt y orden', async () => {
    const { dependencies, images, storage } = makeDependencies([
      makeImage({ id: 'anterior', position: 0 }),
    ]);

    const result = await uploadSiteImage(superadmin, input(), dependencies);

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.image.objectKey).toMatch(/^site\/[0-9a-f-]{36}\.png$/);
    expect(images.createCalls).toEqual([
      {
        settingsId: 'church-1',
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
      input({ file: file({ mime: 'image/webp' }), slot: 'giving' }),
      dependencies,
    );

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.image.objectKey).toMatch(/\.webp$/);
    expect(images.createCalls[0].slot).toBe('giving');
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
    ['más de 2 MB', input({ file: file({ size: MAX_SITE_IMAGE_BYTES + 1 }) }), /2 MB/],
    ['slot desconocido', input({ slot: 'inventado' }), /galería no existe/],
    ['alt vacío', input({ alt: '   ' }), /Describe la imagen/],
  ])('rechaza %s sin escribir en BD ni RustFS', async (_name, invalid, error) => {
    const { dependencies, images, storage } = makeDependencies();

    const result = await uploadSiteImage(superadmin, invalid, dependencies);

    expect(result).toMatchObject({ status: 'invalid', error: expect.stringMatching(error) });
    expect(images.createCalls).toEqual([]);
    expect(storage.objects.size).toBe(0);
  });

  it('no sube el objeto si no hay configuración asociada', async () => {
    const { dependencies, storage } = makeDependencies([], null);

    await expect(uploadSiteImage(superadmin, input(), dependencies)).resolves.toMatchObject({
      status: 'invalid',
      error: expect.stringMatching(/configuración/),
    });
    expect(storage.objects.size).toBe(0);
  });

  it('compensa borrando el objeto nuevo si falla la BD tras el put', async () => {
    const { dependencies, images, storage } = makeDependencies();
    images.failCreate = true;

    const result = await uploadSiteImage(superadmin, input(), dependencies);

    expect(result).toMatchObject({ status: 'invalid', error: expect.stringMatching(/No se pudo guardar/) });
    expect(storage.objects.size).toBe(0);
    expect(storage.deletedKeys).toHaveLength(1);
    expect(images.rows).toEqual([]);
  });

  it('devuelve error recuperable si falla el put y no escribe en BD', async () => {
    const { dependencies, images, storage } = makeDependencies();
    const put = vi.spyOn(storage, 'put').mockRejectedValue(new Error('RustFS caído'));

    const result = await uploadSiteImage(superadmin, input(), dependencies);

    expect(result).toMatchObject({ status: 'invalid', error: expect.stringMatching(/No se pudo subir/) });
    expect(put).toHaveBeenCalledTimes(1);
    expect(images.createCalls).toEqual([]);
  });

  it.each([[pastor], [null]])('rechaza al usuario %s sin escribir nada', async (user) => {
    const { dependencies, images, storage } = makeDependencies();

    const result = await uploadSiteImage(user, input(), dependencies);

    expect(result).toMatchObject({ status: 'forbidden', error: expect.stringMatching(/permiso/) });
    expect(images.createCalls).toEqual([]);
    expect(storage.objects.size).toBe(0);
  });
});
