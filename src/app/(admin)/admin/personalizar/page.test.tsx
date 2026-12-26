import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionUser } from '@/features/auth/domain/session';
import type { ActiveScope } from '@/features/shell/domain/active-scope';
import { settingsFixture } from '@/features/site/__tests__/fixtures';
import type { SiteImage } from '@/features/site/domain/site-image';
import { pastor, sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  scope: { kind: 'global' } as ActiveScope,
}));
const navigation = vi.hoisted(() => ({ redirect: vi.fn() }));
const repository = vi.hoisted(() => ({
  findSettings: vi.fn(),
  findSedeSettings: vi.fn(),
  list: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/navigation', () => ({ redirect: navigation.redirect }));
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
vi.mock('@/features/site/data/site-settings-repository', () => ({
  PrismaSiteSettingsRepository: class {
    find = repository.findSettings;
  },
}));
vi.mock('@/features/site/data/sede-site-settings-repository', () => ({
  PrismaSedeSiteSettingsRepository: class {
    find = repository.findSedeSettings;
  },
}));
vi.mock('@/features/site/data/site-image-repository', () => ({
  PrismaSiteImageRepository: class {
    list = repository.list;
  },
}));
vi.mock('@/features/site/presentation/site-images-manager', () => ({
  SiteImagesManager: ({
    images,
    scope,
    sedeName,
  }: {
    images: readonly { id: string }[];
    scope: string;
    sedeName?: string;
  }) => (
    <section aria-label="Imágenes del sitio">{`${scope}:${sedeName ?? 'Global'}:${images.length}`}</section>
  ),
}));
vi.mock('@/features/site/presentation/site-settings-form', () => ({
  SiteSettingsForm: ({ settings }: { settings: { name: string } }) => (
    <div>{`Formulario global de ${settings.name}`}</div>
  ),
}));
vi.mock('@/features/site/presentation/sede-site-settings-form', () => ({
  SedeSiteSettingsForm: ({
    settings,
    sedeName,
  }: {
    settings: { siteTitle: string | null };
    sedeName: string;
  }) => <div>{`Formulario sede ${sedeName}: ${settings.siteTitle ?? 'vacío'}`}</div>,
}));

import AdminPersonalizarPage from './page';

const NOW = new Date('2026-12-19T10:00:00.000Z');

function siteImage(id: string, sedeId: string | null = null): SiteImage {
  return {
    id,
    settingsId: 'church-1',
    sedeId,
    slot: 'hero',
    objectKey: `site/${id}.png`,
    mime: 'image/png',
    size: 8,
    alt: 'Comunidad reunida',
    position: 0,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

function setSedeScope(sedeId = 'sede-1', name = 'Templo Principal') {
  state.scope = { kind: 'sede', slug: sedeId, sedeId, name };
}

describe('AdminPersonalizarPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
    state.scope = { kind: 'global' };
    repository.findSettings.mockResolvedValue(settingsFixture);
    repository.findSedeSettings.mockResolvedValue({
      sedeId: 'sede-1',
      siteTitle: 'Comunidad del Norte',
      contactEmail: null,
      phone: null,
    });
    repository.list.mockResolvedValue([]);
    navigation.redirect.mockImplementation(() => {
      throw new Error('REDIRECT_LOGIN');
    });
  });

  it('redirige a /login sin sesión', async () => {
    await expect(AdminPersonalizarPage()).rejects.toThrow('REDIRECT_LOGIN');
  });

  it('muestra el formulario global con logo y las galerías globales al superadmin en Global', async () => {
    state.user = superadmin;
    repository.list.mockResolvedValue([siteImage('img-1'), siteImage('img-2'), siteImage('img-3', 'sede-1')]);

    render(await AdminPersonalizarPage());

    expect(
      screen.getByRole('heading', { level: 1, name: 'Personalizar sitio público · Global' }),
    ).toBeVisible();
    expect(screen.getByText('Formulario global de Iglesia Gracia')).toBeVisible();
    expect(screen.getByRole('region', { name: 'Imágenes del sitio' })).toHaveTextContent(
      'global:Global:3',
    );
    expect(repository.findSettings).toHaveBeenCalledTimes(1);
    expect(repository.list).toHaveBeenCalledWith(null);
    expect(screen.getByText(/No hay cuenta bancaria global/)).toBeVisible();
  });

  it('el superadmin con una sede activa edita los textos y galerías de esa sede, sin formulario global', async () => {
    state.user = superadmin;
    setSedeScope('sede-1', 'Templo Principal');
    repository.list.mockResolvedValue([siteImage('img-1', 'sede-1')]);

    render(await AdminPersonalizarPage());

    expect(
      screen.getByRole('heading', { level: 1, name: 'Personalizar sitio público · Templo Principal' }),
    ).toBeVisible();
    expect(screen.getByText('Formulario sede Templo Principal: Comunidad del Norte')).toBeVisible();
    expect(screen.queryByText(/Formulario global/)).toBeNull();
    expect(screen.getByRole('region', { name: 'Imágenes del sitio' })).toHaveTextContent(
      'sede:Templo Principal:1',
    );
    expect(repository.findSedeSettings).toHaveBeenCalledWith('sede-1');
    expect(repository.list).toHaveBeenCalledWith('sede-1');
    expect(repository.findSettings).not.toHaveBeenCalled();
    expect(screen.getByText(/El logo, la moneda y la zona horaria son globales/)).toBeVisible();
  });

  it.each([
    ['ADMIN de la sede', sedeAdmin],
    ['PASTOR de la sede', pastor],
  ])('%s edita su propia sede sin ver logo global', async (_name, user) => {
    state.user = user;
    setSedeScope('sede-1', 'Templo Principal');

    render(await AdminPersonalizarPage());

    expect(screen.getByText('Formulario sede Templo Principal: Comunidad del Norte')).toBeVisible();
    expect(repository.findSettings).not.toHaveBeenCalled();
    expect(repository.list).toHaveBeenCalledWith('sede-1');
  });

  it('muestra la tarjeta de permiso a un VIEWER sin consultar datos', async () => {
    state.user = viewer;
    setSedeScope('sede-1', 'Templo Principal');

    render(await AdminPersonalizarPage());

    expect(screen.getByText(/No tienes permiso para personalizar el sitio/)).toBeVisible();
    expect(screen.queryByText(/Formulario/)).toBeNull();
    expect(screen.queryByRole('region', { name: 'Imágenes del sitio' })).toBeNull();
    expect(repository.findSettings).not.toHaveBeenCalled();
    expect(repository.findSedeSettings).not.toHaveBeenCalled();
    expect(repository.list).not.toHaveBeenCalled();
  });

  it.each([
    ['PASTOR en Global', pastor, { kind: 'global' } as ActiveScope],
    ['PASTOR en otra sede', pastor, { kind: 'sede', slug: 'sede-2', sedeId: 'sede-2', name: 'Otra' } as ActiveScope],
    ['ADMIN en Global', sedeAdmin, { kind: 'global' } as ActiveScope],
  ])('no ofrece el formulario a %s ni consulta datos', async (_name, user, scope) => {
    state.user = user;
    state.scope = scope;

    render(await AdminPersonalizarPage());

    expect(screen.getByText(/No tienes permiso para personalizar el sitio/)).toBeVisible();
    expect(screen.queryByText(/Formulario/)).toBeNull();
    expect(screen.queryByRole('region', { name: 'Imágenes del sitio' })).toBeNull();
    expect(repository.findSettings).not.toHaveBeenCalled();
    expect(repository.findSedeSettings).not.toHaveBeenCalled();
    expect(repository.list).not.toHaveBeenCalled();
  });
});
