import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSite } from '@/features/site/__tests__/fixtures';
import type { PublicSite } from '@/features/site/domain/public-site';

const state = vi.hoisted(() => ({ site: null as PublicSite | null }));
const navigation = vi.hoisted(() => ({ redirect: vi.fn() }));
const useCase = vi.hoisted(() => ({ getPublicSite: vi.fn() }));
const pathname = vi.hoisted(() => ({ value: '/web' as string | null }));

vi.mock('@/features/site/application/get-public-site', () => ({
  getPublicSite: useCase.getPublicSite,
}));
vi.mock('next/navigation', () => ({
  redirect: navigation.redirect,
  usePathname: () => pathname.value,
}));

import WebLayout from './layout';

describe('WebLayout', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.site = makeSite();
    pathname.value = '/web';
    useCase.getPublicSite.mockImplementation(async () => state.site);
    navigation.redirect.mockImplementation(() => {
      throw new Error('REDIRECT_SETUP');
    });
  });

  it('muestra cabecera y footer con datos globales reales sin sesión', async () => {
    render(
      await WebLayout({ children: <p>Contenido público</p> }),
    );

    expect(screen.getAllByText('Iglesia Gracia').length).toBeGreaterThan(0);
    expect(screen.getByRole('navigation', { name: 'Navegación del sitio' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Inicio' })).toHaveAttribute('href', '/web');
    expect(screen.getByRole('link', { name: 'hola@gracia.org' })).toBeVisible();
    expect(document.querySelector('img')).toHaveAttribute('src', '/api/assets/logos/gracia.png');
    expect(screen.getByText('Contenido público')).toBeVisible();
  });

  it('en una ruta de sede muestra los textos efectivos de la sede y conserva el logo global', async () => {
    pathname.value = '/web/templo-principal';
    state.site = makeSite({
      sedes: [
        {
          ...makeSite().sedes[0],
          siteTitle: 'Comunidad del Norte',
          contactEmail: 'norte@gracia.org',
          phone: '+57 300 999 9999',
        },
      ],
    });

    render(await WebLayout({ children: <p>Contenido de sede</p> }));

    expect(screen.getAllByText('Comunidad del Norte').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'norte@gracia.org' })).toBeVisible();
    expect(screen.getByRole('link', { name: '+57 300 999 9999' })).toBeVisible();
    expect(document.querySelector('img')).toHaveAttribute('src', '/api/assets/logos/gracia.png');
  });

  it('redirige a /setup cuando no está instalado', async () => {
    state.site = null;

    await expect(WebLayout({ children: <p>x</p> })).rejects.toThrow('REDIRECT_SETUP');
    expect(navigation.redirect).toHaveBeenCalledWith('/setup');
  });
});
