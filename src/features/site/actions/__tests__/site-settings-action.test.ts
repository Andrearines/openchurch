import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import type { ActiveScope } from '@/features/shell/domain/active-scope';
import { pastor, sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  scope: { kind: 'global' } as ActiveScope,
  update: vi.fn(),
  updateSede: vi.fn(),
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
vi.mock('../../application/update-site-settings', () => ({ updateSiteSettings: state.update }));
vi.mock('../../application/update-sede-site-settings', () => ({
  updateSedeSiteSettings: state.updateSede,
}));
vi.mock('../../data/site-settings-repository', () => ({ PrismaSiteSettingsRepository: class {} }));
vi.mock('../../data/sede-site-settings-repository', () => ({
  PrismaSedeSiteSettingsRepository: class {},
}));
vi.mock('@/features/storage/data/rustfs-file-storage-repository', () => ({
  rustfsConfigFromEnv: () => ({}),
  RustfsFileStorageRepository: class {},
}));

import { updateSiteSettingsAction } from '../site-settings-action';
import { INITIAL_SETTINGS_STATE } from '../site-action-states';

function form(extra: Record<string, string> = {}): FormData {
  const data = new FormData();
  data.set('name', 'Iglesia Renovada');
  data.set('contactEmail', 'nuevo@gracia.org');
  data.set('phone', '+57 300 999 8888');
  data.set('currency', 'COP');
  data.set('timezone', 'America/Bogota');
  for (const [key, value] of Object.entries(extra)) data.set(key, value);
  return data;
}

function sedeForm(): FormData {
  const data = form({ sedeId: 'sede-2', scope: 'sede-2' });
  data.set('logo', new File([new Uint8Array([1, 2, 3])], 'logo.png', { type: 'image/png' }));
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

describe('updateSiteSettingsAction', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
    state.scope = { kind: 'global' };
    state.update.mockResolvedValue({ status: 'ok', settings: {} });
    state.updateSede.mockResolvedValue({
      status: 'ok',
      settings: { sedeId: 'sede-1', siteTitle: null, contactEmail: null, phone: null },
    });
  });

  it('rechaza a un rol de sede en ámbito global sin escritura ni revalidación', async () => {
    state.user = pastor;

    await expect(updateSiteSettingsAction(INITIAL_SETTINGS_STATE, form())).resolves.toMatchObject({
      error: /No tienes permiso/,
    });
    expect(state.update).not.toHaveBeenCalled();
    expect(state.updateSede).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('el superadmin guarda los textos globales y revalida admin y público layouts', async () => {
    state.user = superadmin;

    await expect(updateSiteSettingsAction(INITIAL_SETTINGS_STATE, form())).resolves.toMatchObject({
      error: null,
      success: /publicados/,
    });
    expect(state.update).toHaveBeenCalledTimes(1);
    expect(state.updateSede).not.toHaveBeenCalled();
    expectLayoutsRevalidated();
    expect(revalidatePath).not.toHaveBeenCalledWith('/web');
    expect(revalidatePath).not.toHaveBeenCalledWith('/(public)/web/[sede]', 'page');
  });

  it.each([
    ['ADMIN de la sede', sedeAdmin],
    ['PASTOR de la sede', pastor],
    ['superadmin con sede activa', superadmin],
  ])('%s guarda solo los textos de la sede e ignora logo/moneda/zona del FormData', async (_name, user) => {
    state.user = user;
    setSedeScope('sede-1', 'Templo Principal');

    await expect(
      updateSiteSettingsAction(INITIAL_SETTINGS_STATE, sedeForm()),
    ).resolves.toEqual({ error: null, success: 'Los cambios ya están publicados.' });

    expect(state.update).not.toHaveBeenCalled();
    expect(state.updateSede).toHaveBeenCalledTimes(1);
    expect(state.updateSede).toHaveBeenCalledWith(
      user,
      'sede-1',
      {
        siteTitle: 'Iglesia Renovada',
        contactEmail: 'nuevo@gracia.org',
        phone: '+57 300 999 8888',
      },
      expect.objectContaining({ settings: expect.anything() }),
    );
    const passedInput = state.updateSede.mock.calls[0][2];
    expect(passedInput).not.toHaveProperty('logo');
    expect(passedInput).not.toHaveProperty('currency');
    expect(passedInput).not.toHaveProperty('timezone');
    expectLayoutsRevalidated();
  });

  it.each([
    ['PASTOR de otra sede', pastor],
    ['ADMIN de otra sede', sedeAdmin],
    ['VIEWER de la sede', viewer],
    ['sin sesión', null],
  ])('rechaza %s en una sede ajena o sin permiso sin escribir ni revalidar', async (_name, user) => {
    state.user = user;
    setSedeScope('sede-2', 'Otra Sede');

    await expect(
      updateSiteSettingsAction(INITIAL_SETTINGS_STATE, sedeForm()),
    ).resolves.toEqual({
      error: 'No tienes permiso para personalizar el sitio.',
      success: null,
    });
    expect(state.update).not.toHaveBeenCalled();
    expect(state.updateSede).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('rechaza a un VIEWER aunque el ámbito sea su propia sede', async () => {
    state.user = viewer;
    setSedeScope('sede-1');

    await expect(
      updateSiteSettingsAction(INITIAL_SETTINGS_STATE, sedeForm()),
    ).resolves.toMatchObject({ error: /No tienes permiso/ });
    expect(state.updateSede).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('resultado invalid del caso de uso no revalida ni muestra éxito', async () => {
    state.user = superadmin;
    state.update.mockResolvedValue({
      status: 'invalid',
      error: 'Escribe un correo de contacto válido.',
    });

    const result = await updateSiteSettingsAction(INITIAL_SETTINGS_STATE, form());

    expect(result).toEqual({ error: 'Escribe un correo de contacto válido.', success: null });
    expect(state.update).toHaveBeenCalledTimes(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('resultado invalid en sede tampoco revalida ni muestra éxito', async () => {
    state.user = sedeAdmin;
    setSedeScope('sede-1');
    state.updateSede.mockResolvedValue({
      status: 'invalid',
      error: 'Escribe un correo de contacto válido.',
    });

    const result = await updateSiteSettingsAction(INITIAL_SETTINGS_STATE, sedeForm());

    expect(result).toEqual({ error: 'Escribe un correo de contacto válido.', success: null });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('resultado forbidden del caso de uso no revalida ni muestra éxito', async () => {
    state.user = superadmin;
    state.update.mockResolvedValue({
      status: 'forbidden',
      error: 'No tienes permiso para personalizar el sitio.',
    });

    const result = await updateSiteSettingsAction(INITIAL_SETTINGS_STATE, form());

    expect(result).toEqual({
      error: 'No tienes permiso para personalizar el sitio.',
      success: null,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('promesa rechazada devuelve error genérico sin revalidar ni mostrar éxito', async () => {
    state.user = superadmin;
    state.update.mockRejectedValue(new Error('BD no disponible'));

    const result = await updateSiteSettingsAction(INITIAL_SETTINGS_STATE, form());

    expect(result).toEqual({ error: 'No se pudo guardar. Inténtalo de nuevo.', success: null });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('RustFS fallido no filtra credenciales ni revalida', async () => {
    state.user = superadmin;
    state.update.mockRejectedValue(new Error('RUSTFS_SECRET_ACCESS_KEY=secreto'));

    const result = await updateSiteSettingsAction(INITIAL_SETTINGS_STATE, form());

    expect(result.error).toBe('No se pudo guardar. Inténtalo de nuevo.');
    expect(result.error).not.toMatch(/secreto|RUSTFS|credencial/i);
    expect(result.success).toBeNull();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('si falla la revalidación devuelve error en español sin lanzar ni afirmar éxito', async () => {
    state.user = superadmin;
    vi.mocked(revalidatePath).mockImplementation(() => {
      throw new Error('caché no disponible');
    });

    const result = await updateSiteSettingsAction(INITIAL_SETTINGS_STATE, form());

    expect(result).toEqual({
      error:
        'Los cambios se guardaron, pero no se pudo actualizar el sitio. Recarga la página para verlos.',
      success: null,
    });
    expect(state.update).toHaveBeenCalledTimes(1);
    expect(result.success).toBeNull();
  });
});
