import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { pastor, superadmin } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  update: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
}));
vi.mock('../../application/update-site-settings', () => ({ updateSiteSettings: state.update }));
vi.mock('../../data/site-settings-repository', () => ({ PrismaSiteSettingsRepository: class {} }));
vi.mock('@/features/storage/data/rustfs-file-storage-repository', () => ({
  rustfsConfigFromEnv: () => ({}),
  RustfsFileStorageRepository: class {},
}));

import { updateSiteSettingsAction } from '../site-settings-action';
import { INITIAL_SETTINGS_STATE } from '../site-action-states';

function form(): FormData {
  const data = new FormData();
  data.set('name', 'Iglesia Renovada');
  data.set('contactEmail', 'nuevo@gracia.org');
  data.set('phone', '+57 300 999 8888');
  data.set('currency', 'COP');
  data.set('timezone', 'America/Bogota');
  return data;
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
    state.update.mockResolvedValue({ status: 'ok', settings: {} });
  });

  it('rechaza a un rol de sede sin escritura ni revalidación', async () => {
    state.user = pastor;

    await expect(updateSiteSettingsAction(INITIAL_SETTINGS_STATE, form())).resolves.toMatchObject({
      error: /No tienes permiso/,
    });
    expect(state.update).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('el superadmin guarda y revalida admin y público layouts', async () => {
    state.user = superadmin;

    await expect(updateSiteSettingsAction(INITIAL_SETTINGS_STATE, form())).resolves.toMatchObject({
      error: null,
      success: /publicados/,
    });
    expect(state.update).toHaveBeenCalledTimes(1);
    expectLayoutsRevalidated();
    expect(revalidatePath).not.toHaveBeenCalledWith('/web');
    expect(revalidatePath).not.toHaveBeenCalledWith('/(public)/web/[sede]', 'page');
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
