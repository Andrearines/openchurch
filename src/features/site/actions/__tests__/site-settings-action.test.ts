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

import { INITIAL_SETTINGS_STATE, updateSiteSettingsAction } from '../site-settings-action';

function form(): FormData {
  const data = new FormData();
  data.set('name', 'Iglesia Renovada');
  data.set('contactEmail', 'nuevo@gracia.org');
  data.set('phone', '+57 300 999 8888');
  data.set('currency', 'COP');
  data.set('timezone', 'America/Bogota');
  return data;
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

  it('el superadmin guarda y revalida /web y /web/[sede]', async () => {
    state.user = superadmin;

    await expect(updateSiteSettingsAction(INITIAL_SETTINGS_STATE, form())).resolves.toMatchObject({
      error: null,
      success: /publicados/,
    });
    expect(state.update).toHaveBeenCalledTimes(1);
    expect(revalidatePath).toHaveBeenCalledWith('/web');
    expect(revalidatePath).toHaveBeenCalledWith('/(public)/web/[sede]', 'page');
  });
});
