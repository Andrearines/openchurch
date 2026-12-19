import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionUser } from '@/features/auth/domain/session';
import { settingsFixture } from '@/features/site/__tests__/fixtures';
import { pastor, superadmin } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({ user: null as SessionUser | null }));
const navigation = vi.hoisted(() => ({ redirect: vi.fn() }));
const repository = vi.hoisted(() => ({ find: vi.fn() }));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/navigation', () => ({ redirect: navigation.redirect }));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
}));
vi.mock('@/features/site/data/site-settings-repository', () => ({
  PrismaSiteSettingsRepository: class {
    find = repository.find;
  },
}));
vi.mock('@/features/site/presentation/site-settings-form', () => ({
  SiteSettingsForm: ({ settings }: { settings: { name: string } }) => (
    <div>{`Formulario de ${settings.name}`}</div>
  ),
}));

import AdminPersonalizarPage from './page';

describe('AdminPersonalizarPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
    repository.find.mockResolvedValue(settingsFixture);
    navigation.redirect.mockImplementation(() => {
      throw new Error('REDIRECT_LOGIN');
    });
  });

  it('redirige a /login sin sesión', async () => {
    await expect(AdminPersonalizarPage()).rejects.toThrow('REDIRECT_LOGIN');
  });

  it('muestra el formulario con los datos reales al superadmin', async () => {
    state.user = superadmin;

    render(await AdminPersonalizarPage());

    expect(screen.getByRole('heading', { level: 1, name: 'Personalizar sitio público' })).toBeVisible();
    expect(screen.getByText('Formulario de Iglesia Gracia')).toBeVisible();
    expect(screen.getByText(/No hay cuenta bancaria global/)).toBeVisible();
  });

  it('no ofrece el formulario a un rol de sede', async () => {
    state.user = pastor;

    render(await AdminPersonalizarPage());

    expect(screen.getByText(/No tienes permiso/)).toBeVisible();
    expect(screen.queryByText(/Formulario de/)).toBeNull();
    expect(repository.find).not.toHaveBeenCalled();
  });
});
