import { describe, expect, it } from 'vitest';
import { pastor, superadmin } from '@/features/users/__tests__/fixtures';
import { makeDependencies, makeImage } from './site-image-fakes';
import { updateSiteImage } from '../update-site-image';

describe('updateSiteImage', () => {
  it('guarda el alt normalizado de la imagen pedida', async () => {
    const { dependencies, images } = makeDependencies([makeImage()]);

    const result = await updateSiteImage(superadmin, 'img-1', '  Mesa compartida  ', dependencies);

    expect(result).toMatchObject({ status: 'ok', image: { alt: 'Mesa compartida' } });
    expect(images.rows[0].alt).toBe('Mesa compartida');
  });

  it('rechaza alt vacío sin tocar la BD', async () => {
    const { dependencies, images } = makeDependencies([makeImage()]);

    await expect(updateSiteImage(superadmin, 'img-1', '   ', dependencies)).resolves.toMatchObject({
      status: 'invalid',
      error: expect.stringMatching(/Describe la imagen/),
    });
    expect(images.rows[0].alt).toBe('Comunidad reunida');
  });

  it('informa si la imagen ya no existe', async () => {
    const { dependencies } = makeDependencies();

    await expect(updateSiteImage(superadmin, 'ausente', 'Foto', dependencies)).resolves.toMatchObject({
      status: 'notfound',
    });
  });

  it('devuelve error recuperable si falla la BD', async () => {
    const { dependencies, images } = makeDependencies([makeImage()]);
    images.failFind = true;

    await expect(updateSiteImage(superadmin, 'img-1', 'Foto', dependencies)).resolves.toMatchObject({
      status: 'invalid',
      error: expect.stringMatching(/No se pudo guardar/),
    });
  });

  it.each([[pastor], [null]])('rechaza al usuario %s sin leer ni escribir', async (user) => {
    const { dependencies, images } = makeDependencies([makeImage()]);

    const result = await updateSiteImage(user, 'img-1', 'Otra descripción', dependencies);

    expect(result).toMatchObject({ status: 'forbidden' });
    expect(images.rows[0].alt).toBe('Comunidad reunida');
  });
});
