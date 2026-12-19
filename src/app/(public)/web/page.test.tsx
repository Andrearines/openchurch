import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSite } from '@/features/site/__tests__/fixtures';
import type { PublicSite } from '@/features/site/domain/public-site';
import {
  emptySiteImageGalleries,
  type PublicSiteImage,
  type SiteImageGalleries,
} from '@/features/site/domain/site-image';

const state = vi.hoisted(() => ({ site: null as PublicSite | null }));
const navigation = vi.hoisted(() => ({ redirect: vi.fn() }));
const useCase = vi.hoisted(() => ({ getPublicSite: vi.fn(), getSiteImageGalleries: vi.fn() }));

vi.mock('@/features/site/application/get-public-site', () => ({
  getPublicSite: useCase.getPublicSite,
  getSiteImageGalleries: useCase.getSiteImageGalleries,
}));
vi.mock('next/navigation', () => ({
  redirect: navigation.redirect,
}));

import WebHomePage from './page';

describe('WebHomePage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.site = makeSite();
    useCase.getPublicSite.mockImplementation(async () => state.site);
    useCase.getSiteImageGalleries.mockImplementation(async () => emptySiteImageGalleries());
    navigation.redirect.mockImplementation(() => {
      throw new Error('REDIRECT_SETUP');
    });
  });

  it('muestra la identidad real, placeholders honestos y las sedes', async () => {
    render(await WebHomePage());

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Iglesia Gracia');
    expect(screen.queryByText('Próximamente')).toBeNull();
    expect(screen.getByRole('link', { name: /Blog/ })).toHaveAttribute('href', '/web/blog');
    expect(screen.getByRole('link', { name: /Prédicas/ })).toHaveAttribute('href', '/web/predicas');
    expect(screen.getByRole('link', { name: /Eventos/ })).toHaveAttribute('href', '/web/eventos');
    expect(screen.getByRole('link', { name: /Proyectos/ })).toHaveAttribute(
      'href',
      '/web/proyectos',
    );
    expect(screen.getByRole('link', { name: /Templo Principal/ })).toHaveAttribute(
      'href',
      '/web/templo-principal',
    );
  });

  it('no menciona pasarelas ni cifras de ejemplo', async () => {
    const { container } = render(await WebHomePage());

    expect(container.textContent).not.toMatch(/stripe|paypal|1,250|12,450/i);
    expect(screen.queryByRole('form')).toBeNull();
  });

  it('muestra la primera imagen global ordenada del hero', async () => {
    const image: PublicSiteImage = {
      id: 'hero-1',
      slot: 'hero',
      objectKey: 'site/hero.png',
      mime: 'image/png',
      alt: 'Portada global de la iglesia',
      position: 0,
      url: '/api/assets/site/hero.png',
    };
    const galleries: SiteImageGalleries = { ...emptySiteImageGalleries(), hero: [image] };
    useCase.getSiteImageGalleries.mockImplementation(async () => galleries);

    render(await WebHomePage());

    expect(useCase.getSiteImageGalleries).toHaveBeenCalledTimes(1);
    expect(screen.getByAltText('Portada global de la iglesia')).toHaveAttribute(
      'src',
      '/api/assets/site/hero.png',
    );
  });

  it('redirige a /setup si no hay iglesia configurada', async () => {
    state.site = null;

    await expect(WebHomePage()).rejects.toThrow('REDIRECT_SETUP');
    expect(navigation.redirect).toHaveBeenCalledWith('/setup');
  });
});
