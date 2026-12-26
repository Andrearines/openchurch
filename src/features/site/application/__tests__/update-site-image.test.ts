import { describe, expect, it } from 'vitest';
import { pastor, sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import { makeDependencies, makeImage } from './site-image-fakes';
import { updateSiteImage } from '../update-site-image';

describe('updateSiteImage', () => {
  it('guarda el alt normalizado de la imagen del ámbito activo', async () => {
    const { dependencies, images } = makeDependencies([makeImage()]);

    const result = await updateSiteImage(superadmin, null, 'img-1', '  Mesa compartida  ', dependencies);

    expect(result).toMatchObject({ status: 'ok', image: { alt: 'Mesa compartida' } });
    expect(images.rows[0].alt).toBe('Mesa compartida');
  });

  it('un ADMIN o PASTOR edita el alt de una imagen de su sede', async () => {
    for (const user of [sedeAdmin, pastor]) {
      const { dependencies, images } = makeDependencies([
        makeImage({ id: 'img-sede', sedeId: 'sede-1', alt: 'Original' }),
      ]);

      const result = await updateSiteImage(user, 'sede-1', 'img-sede', 'Nueva', dependencies);

      expect(result).toMatchObject({ status: 'ok', image: { alt: 'Nueva', sedeId: 'sede-1' } });
      expect(images.rows[0].alt).toBe('Nueva');
    }
  });

  it('devuelve notfound si la imagen pertenece a otro ámbito', async () => {
    const { dependencies, images } = makeDependencies([
      makeImage({ id: 'img-global', sedeId: null, alt: 'Global' }),
      makeImage({ id: 'img-otra', sedeId: 'sede-2', alt: 'Otra sede' }),
    ]);

    await expect(
      updateSiteImage(sedeAdmin, 'sede-1', 'img-global', 'Cambio', dependencies),
    ).resolves.toMatchObject({ status: 'notfound' });
    await expect(
      updateSiteImage(sedeAdmin, 'sede-1', 'img-otra', 'Cambio', dependencies),
    ).resolves.toMatchObject({ status: 'notfound' });
    expect(images.rows[0].alt).toBe('Global');
    expect(images.rows[1].alt).toBe('Otra sede');
  });

  it('rechaza alt vacío sin tocar la BD', async () => {
    const { dependencies, images } = makeDependencies([makeImage()]);

    await expect(updateSiteImage(superadmin, null, 'img-1', '   ', dependencies)).resolves.toMatchObject({
      status: 'invalid',
      error: expect.stringMatching(/Describe la imagen/),
    });
    expect(images.rows[0].alt).toBe('Comunidad reunida');
  });

  it('informa si la imagen ya no existe', async () => {
    const { dependencies } = makeDependencies();

    await expect(updateSiteImage(superadmin, null, 'ausente', 'Foto', dependencies)).resolves.toMatchObject({
      status: 'notfound',
    });
  });

  it('devuelve error recuperable si falla la BD', async () => {
    const { dependencies, images } = makeDependencies([makeImage()]);
    images.failFind = true;

    await expect(updateSiteImage(superadmin, null, 'img-1', 'Foto', dependencies)).resolves.toMatchObject({
      status: 'invalid',
      error: expect.stringMatching(/No se pudo guardar/),
    });
  });

  it.each([
    ['pastor en global', pastor, null],
    ['pastor en otra sede', pastor, 'sede-2'],
    ['admin en global', sedeAdmin, null],
    ['admin en otra sede', sedeAdmin, 'sede-2'],
    ['viewer en su sede', viewer, 'sede-1'],
    ['sin usuario', null, 'sede-1'],
  ])('rechaza %s sin leer ni escribir', async (_name, user, scope) => {
    const { dependencies, images } = makeDependencies([makeImage()]);

    const result = await updateSiteImage(user, scope, 'img-1', 'Otra descripción', dependencies);

    expect(result).toMatchObject({ status: 'forbidden' });
    expect(images.rows[0].alt).toBe('Comunidad reunida');
  });
});
