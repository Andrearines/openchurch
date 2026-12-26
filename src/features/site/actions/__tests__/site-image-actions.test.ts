import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import type { ActiveScope } from '@/features/shell/domain/active-scope';
import { pastor, sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  scope: { kind: 'global' } as ActiveScope,
}));
const useCases = vi.hoisted(() => ({
  uploadSiteImage: vi.fn(),
  updateSiteImage: vi.fn(),
  reorderSiteImages: vi.fn(),
  deleteSiteImage: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
}));
vi.mock('@/features/shell/application/scope-resolver', () => ({
  resolveScopeFromRequest: vi.fn(async () => ({
    scope: state.scope,
    allowed: [state.scope],
    error: null,
  })),
}));
vi.mock('../../application/upload-site-image', () => ({ uploadSiteImage: useCases.uploadSiteImage }));
vi.mock('../../application/update-site-image', () => ({ updateSiteImage: useCases.updateSiteImage }));
vi.mock('../../application/reorder-site-images', () => ({ reorderSiteImages: useCases.reorderSiteImages }));
vi.mock('../../application/delete-site-image', () => ({ deleteSiteImage: useCases.deleteSiteImage }));
vi.mock('../../data/site-image-repository', () => ({ PrismaSiteImageRepository: class {} }));
vi.mock('@/features/storage/data/rustfs-file-storage-repository', () => ({
  rustfsConfigFromEnv: () => ({}),
  RustfsFileStorageRepository: class {},
}));

import {
  deleteSiteImageAction,
  reorderSiteImagesAction,
  updateSiteImageAction,
  uploadSiteImageAction,
} from '../site-image-actions';
import { INITIAL_SITE_IMAGE_STATE } from '../site-action-states';

function form(entries: Record<string, string | File> = {}): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(entries)) data.set(name, value);
  return data;
}

function uploadForm(): FormData {
  const data = form({ slot: 'hero', alt: 'Comunidad reunida' });
  data.set('image', new File([new Uint8Array([1, 2, 3])], 'foto.png', { type: 'image/png' }));
  return data;
}

function setSedeScope(sedeId = 'sede-1', name = 'Templo Principal') {
  state.scope = { kind: 'sede', slug: sedeId, sedeId, name };
}

function expectLayoutsRevalidated() {
  expect(revalidatePath).toHaveBeenCalledTimes(2);
  expect(revalidatePath).toHaveBeenNthCalledWith(1, '/(admin)/admin', 'layout');
  expect(revalidatePath).toHaveBeenNthCalledWith(2, '/(public)/web', 'layout');
}

describe('site-image-actions', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = superadmin;
    state.scope = { kind: 'global' };
    for (const useCase of Object.values(useCases)) {
      useCase.mockResolvedValue({ status: 'ok' });
    }
  });

  it('sube un único archivo por envío en ámbito global y revalida admin y público layouts', async () => {
    await expect(
      uploadSiteImageAction(INITIAL_SITE_IMAGE_STATE, uploadForm()),
    ).resolves.toEqual({ error: null, success: 'Imagen publicada.' });

    expect(useCases.uploadSiteImage).toHaveBeenCalledTimes(1);
    const [user, scope, input, dependencies] = useCases.uploadSiteImage.mock.calls[0];
    expect(user).toEqual(superadmin);
    expect(scope).toBeNull();
    expect(input).toMatchObject({
      slot: 'hero',
      alt: 'Comunidad reunida',
      file: { fileName: 'foto.png', mime: 'image/png', size: 3, bytes: new Uint8Array([1, 2, 3]) },
    });
    expect(dependencies).toHaveProperty('images');
    expect(dependencies).toHaveProperty('storage');
    expectLayoutsRevalidated();
    expect(revalidatePath).not.toHaveBeenCalledWith('/web');
    expect(revalidatePath).not.toHaveBeenCalledWith('/(public)/web/[sede]', 'page');
  });

  it('pasa scope, alt, id y orden desde el servidor y el FormData a cada caso de uso', async () => {
    await updateSiteImageAction(INITIAL_SITE_IMAGE_STATE, form({ imageId: 'img-1', alt: 'Nuevo alt' }));
    const reorder = form({ slot: 'blog', imageIds: 'b' });
    reorder.append('imageIds', 'a');
    await reorderSiteImagesAction(INITIAL_SITE_IMAGE_STATE, reorder);
    await deleteSiteImageAction(INITIAL_SITE_IMAGE_STATE, form({ imageId: 'img-1' }));

    expect(useCases.updateSiteImage.mock.calls[0].slice(1, 4)).toEqual([null, 'img-1', 'Nuevo alt']);
    expect(useCases.reorderSiteImages.mock.calls[0].slice(1, 4)).toEqual([null, 'blog', ['b', 'a']]);
    expect(useCases.deleteSiteImage.mock.calls[0].slice(1, 3)).toEqual([null, 'img-1']);
  });

  it('un ADMIN o PASTOR de sede opera solo sobre el ámbito activo de su sede', async () => {
    state.user = pastor;
    setSedeScope('sede-1');
    const sneaky = uploadForm();
    sneaky.set('sedeId', 'sede-2');
    sneaky.set('scope', 'sede-2');

    await expect(uploadSiteImageAction(INITIAL_SITE_IMAGE_STATE, sneaky)).resolves.toEqual({
      error: null,
      success: 'Imagen publicada.',
    });
    await updateSiteImageAction(INITIAL_SITE_IMAGE_STATE, form({ imageId: 'img-1', alt: 'Alt', sedeId: 'sede-2' }));
    await reorderSiteImagesAction(INITIAL_SITE_IMAGE_STATE, form({ slot: 'hero', imageIds: 'a', sedeId: 'sede-2' }));
    await deleteSiteImageAction(INITIAL_SITE_IMAGE_STATE, form({ imageId: 'img-1', sedeId: 'sede-2' }));

    expect(useCases.uploadSiteImage.mock.calls[0][1]).toBe('sede-1');
    expect(useCases.updateSiteImage.mock.calls[0][1]).toBe('sede-1');
    expect(useCases.reorderSiteImages.mock.calls[0][1]).toBe('sede-1');
    expect(useCases.deleteSiteImage.mock.calls[0][1]).toBe('sede-1');
    expect(revalidatePath).toHaveBeenCalledTimes(8);
    expect(revalidatePath).toHaveBeenNthCalledWith(1, '/(admin)/admin', 'layout');
    expect(revalidatePath).toHaveBeenNthCalledWith(2, '/(public)/web', 'layout');
  });

  it('el superadmin puede operar sobre la sede active resuelta en servidor', async () => {
    state.user = superadmin;
    setSedeScope('sede-2', 'Otra Sede');

    await expect(
      uploadSiteImageAction(INITIAL_SITE_IMAGE_STATE, uploadForm()),
    ).resolves.toMatchObject({ error: null });

    expect(useCases.uploadSiteImage.mock.calls[0][1]).toBe('sede-2');
  });

  it('muestra el error recuperable del caso de uso sin revalidar', async () => {
    useCases.uploadSiteImage.mockResolvedValue({
      status: 'invalid',
      error: 'No se pudo guardar la imagen. Inténtalo de nuevo.',
    });

    await expect(uploadSiteImageAction(INITIAL_SITE_IMAGE_STATE, uploadForm())).resolves.toEqual({
      error: 'No se pudo guardar la imagen. Inténtalo de nuevo.',
      success: null,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('promesa rechazada del caso de uso devuelve error genérico sin revalidar', async () => {
    useCases.uploadSiteImage.mockRejectedValue(new Error('BD no disponible'));

    const result = await uploadSiteImageAction(INITIAL_SITE_IMAGE_STATE, uploadForm());

    expect(result).toEqual({ error: 'No se pudo completar la acción.', success: null });
    expect(result.error).not.toMatch(/BD no disponible/);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('RustFS fallido no filtra credenciales ni revalida', async () => {
    useCases.uploadSiteImage.mockRejectedValue(new Error('RUSTFS_SECRET_ACCESS_KEY=secreto'));

    const result = await uploadSiteImageAction(INITIAL_SITE_IMAGE_STATE, uploadForm());

    expect(result.error).toBe('No se pudo completar la acción.');
    expect(result.error).not.toMatch(/secreto|RUSTFS|credencial/i);
    expect(result.success).toBeNull();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each<[string, () => Promise<unknown>]>([
    ['subir', () => uploadSiteImageAction(INITIAL_SITE_IMAGE_STATE, uploadForm())],
    ['editar alt', () => updateSiteImageAction(INITIAL_SITE_IMAGE_STATE, form({ imageId: 'img-1', alt: 'Foto' }))],
    ['ordenar', () => reorderSiteImagesAction(INITIAL_SITE_IMAGE_STATE, form({ slot: 'hero', imageIds: 'a' }))],
    ['retirar', () => deleteSiteImageAction(INITIAL_SITE_IMAGE_STATE, form({ imageId: 'img-1' }))],
  ])('rechaza una llamada directa para %s con un rol de sede en ámbito global', async (_name, call) => {
    state.user = pastor;

    await expect(call()).resolves.toEqual({
      error: 'No tienes permiso para personalizar el sitio.',
      success: null,
    });
    for (const useCase of Object.values(useCases)) expect(useCase).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each<[string, SessionUser | null]>([
    ['PASTOR en otra sede', pastor],
    ['ADMIN en otra sede', sedeAdmin],
    ['VIEWER en su sede', viewer],
    ['sin sesión', null],
  ])('rechaza %s sin tocar casos de uso ni revalidar', async (_name, user) => {
    state.user = user;
    setSedeScope('sede-2', 'Otra Sede');

    await expect(
      deleteSiteImageAction(INITIAL_SITE_IMAGE_STATE, form({ imageId: 'img-1' })),
    ).resolves.toEqual({
      error: 'No tienes permiso para personalizar el sitio.',
      success: null,
    });
    for (const useCase of Object.values(useCases)) expect(useCase).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un VIEWER no puede operar ni siquiera en su propia sede', async () => {
    state.user = viewer;
    setSedeScope('sede-1');

    await expect(
      uploadSiteImageAction(INITIAL_SITE_IMAGE_STATE, uploadForm()),
    ).resolves.toEqual({
      error: 'No tienes permiso para personalizar el sitio.',
      success: null,
    });
    expect(useCases.uploadSiteImage).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('rechaza una llamada directa sin sesión', async () => {
    state.user = null;

    await expect(deleteSiteImageAction(INITIAL_SITE_IMAGE_STATE, form({ imageId: 'img-1' }))).resolves.toMatchObject({
      error: expect.stringMatching(/permiso/),
    });
    expect(useCases.deleteSiteImage).not.toHaveBeenCalled();
  });

  it.each<[string, () => Promise<unknown>]>([
    ['subir', () => uploadSiteImageAction(INITIAL_SITE_IMAGE_STATE, uploadForm())],
    ['editar alt', () => updateSiteImageAction(INITIAL_SITE_IMAGE_STATE, form({ imageId: 'img-1', alt: 'Foto' }))],
    ['ordenar', () => reorderSiteImagesAction(INITIAL_SITE_IMAGE_STATE, form({ slot: 'hero', imageIds: 'a' }))],
    ['retirar', () => deleteSiteImageAction(INITIAL_SITE_IMAGE_STATE, form({ imageId: 'img-1' }))],
  ])('si falla la revalidación, %s devuelve error en español sin lanzar ni afirmar éxito', async (_name, call) => {
    vi.mocked(revalidatePath).mockImplementation(() => {
      throw new Error('caché no disponible');
    });

    const result = (await call()) as { error: string | null; success: string | null };

    expect(result).toEqual({
      error:
        'La acción se completó, pero no se pudo actualizar el sitio. Recarga la página para ver los cambios.',
      success: null,
    });
  });
});
