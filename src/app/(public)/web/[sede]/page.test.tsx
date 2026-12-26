import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSite, sedeFixture } from '@/features/site/__tests__/fixtures';
import type { PublicSedeSite } from '@/features/site/application/get-public-site';
import {
  emptySiteImageGalleries,
  type PublicSiteImage,
  type SiteImageGalleries,
} from '@/features/site/domain/site-image';

const state = vi.hoisted(() => ({
  site: null as PublicSedeSite | null,
}));
const navigation = vi.hoisted(() => ({ notFound: vi.fn() }));
const useCase = vi.hoisted(() => ({ getPublicSiteForSede: vi.fn(), getSiteImageGalleries: vi.fn() }));

vi.mock('@/features/site/application/get-public-site', () => ({
  getPublicSiteForSede: useCase.getPublicSiteForSede,
  getSiteImageGalleries: useCase.getSiteImageGalleries,
}));
vi.mock('next/navigation', () => ({ notFound: navigation.notFound }));

import WebSedePage from './page';

function params(slug: string): { params: Promise<{ sede: string }> } {
  return { params: Promise.resolve({ sede: slug }) };
}

describe('WebSedePage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    const site = makeSite();
    state.site = {
      sede: site.sedes[0],
      churchName: site.name,
      siteName: site.sedes[0].name,
      contactEmail: site.contactEmail,
      phone: site.phone,
    };
    useCase.getPublicSiteForSede.mockImplementation(async () => state.site);
    useCase.getSiteImageGalleries.mockImplementation(async () => emptySiteImageGalleries());
    navigation.notFound.mockImplementation(() => {
      throw new Error('NOT_FOUND');
    });
  });

  it('muestra solo la sede pedida con pastor, ubicación y enlace a ofrendar', async () => {
    const { container } = render(await WebSedePage(params(sedeFixture.slug)));

    expect(useCase.getPublicSiteForSede).toHaveBeenCalledWith(sedeFixture.slug);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Templo Principal');
    expect(screen.getByText('Ana Pérez')).toBeVisible();
    expect(screen.getByText(/Bogotá/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ofrendar a esta sede' })).toHaveAttribute(
      'href',
      '/web/templo-principal/ofrendar',
    );
    expect(screen.getByRole('link', { name: 'Volver al sitio global' })).toHaveAttribute(
      'href',
      '/web',
    );
    expect(container.textContent).not.toMatch(/stripe|paypal/i);
    expect(screen.queryByText('Próximamente')).toBeNull();
    expect(screen.getByRole('link', { name: /Blog/ })).toHaveAttribute(
      'href',
      '/web/templo-principal/blog',
    );
    expect(screen.getByRole('link', { name: /Prédicas/ })).toHaveAttribute(
      'href',
      '/web/templo-principal/predicas',
    );
    expect(screen.getByRole('link', { name: /Eventos/ })).toHaveAttribute(
      'href',
      '/web/templo-principal/eventos',
    );
    expect(screen.getByRole('link', { name: /Proyectos/ })).toHaveAttribute(
      'href',
      '/web/templo-principal/proyectos',
    );
  });

  it('no mezcla datos de otra sede ni del panel', async () => {
    const { container } = render(await WebSedePage(params(sedeFixture.slug)));

    expect(container.textContent).not.toMatch(/Capilla Norte|Administradores y roles|Datos de ejemplo/);
  });

  it('usa la galería del ámbito de la sede (con respaldo global ya resuelto por el caso de uso)', async () => {
    const image: PublicSiteImage = {
      id: 'sermon-1',
      slot: 'sermons',
      objectKey: 'site/sermon.png',
      mime: 'image/png',
      alt: 'Prédica destacada de la sede',
      position: 0,
      url: '/api/assets/site/sermon.png',
    };
    const galleries: SiteImageGalleries = { ...emptySiteImageGalleries(), sermons: [image] };
    useCase.getSiteImageGalleries.mockImplementation(async () => galleries);

    render(await WebSedePage(params(sedeFixture.slug)));

    expect(useCase.getSiteImageGalleries).toHaveBeenCalledTimes(1);
    expect(useCase.getSiteImageGalleries).toHaveBeenCalledWith(sedeFixture.id);
    expect(screen.getByAltText('Prédica destacada de la sede')).toHaveAttribute(
      'src',
      '/api/assets/site/sermon.png',
    );
    expect(useCase.getPublicSiteForSede).toHaveBeenCalledWith(sedeFixture.slug);
  });

  it('muestra el nombre visible efectivo de la sede en el Hero', async () => {
    state.site = {
      ...state.site!,
      sede: { ...state.site!.sede, siteTitle: 'Comunidad del Norte' },
      siteName: 'Comunidad del Norte',
    };

    render(await WebSedePage(params(sedeFixture.slug)));

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Comunidad del Norte');
  });

  it('llama a notFound() para un slug inexistente sin consultar galerías', async () => {
    state.site = null;

    await expect(WebSedePage(params('no-existe'))).rejects.toThrow('NOT_FOUND');
    expect(navigation.notFound).toHaveBeenCalledTimes(1);
    expect(useCase.getSiteImageGalleries).not.toHaveBeenCalled();
  });
});
