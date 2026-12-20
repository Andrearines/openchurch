import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeItem, makeProject } from '@/features/projects/__tests__/fixtures';
import {
  emptySiteImageGalleries,
  type PublicSiteImage,
  type SiteImageGalleries,
} from '@/features/site/domain/site-image';

const useCase = vi.hoisted(() => ({ getPublicProjects: vi.fn() }));
const galleries = vi.hoisted(() => ({ getSiteImageGalleries: vi.fn() }));

vi.mock('@/features/projects/application/get-public-projects', () => ({
  getPublicProjects: useCase.getPublicProjects,
}));
vi.mock('@/features/site/application/get-public-site', () => ({
  getSiteImageGalleries: galleries.getSiteImageGalleries,
}));

import WebProyectosPage from './page';

describe('WebProyectosPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    galleries.getSiteImageGalleries.mockResolvedValue(emptySiteImageGalleries());
    useCase.getPublicProjects.mockResolvedValue({
      projects: [makeProject({ checklistItems: [makeItem({ done: true }), makeItem({ id: 'i2' })] })],
      currency: 'COP',
    });
  });

  it('consulta el ámbito global con todos los proyectos', async () => {
    render(await WebProyectosPage());

    expect(useCase.getPublicProjects).toHaveBeenCalledWith(null);
    expect(screen.getByRole('heading', { level: 1, name: 'Proyectos' })).toBeVisible();
    expect(screen.getAllByText('50%').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /Proyecto uno/ })).toHaveAttribute(
      'href',
      '/web/proyectos/proyecto-uno',
    );
  });

  it('muestra estado vacío cálido', async () => {
    useCase.getPublicProjects.mockResolvedValue({ projects: [], currency: 'COP' });

    render(await WebProyectosPage());

    expect(screen.getByText(/Todavía no hay proyectos publicados/)).toBeVisible();
  });

  it('muestra el marco de la galería de proyectos con la primera imagen', async () => {
    const image: PublicSiteImage = {
      id: 'p1',
      slot: 'projects',
      objectKey: 'site/p.png',
      mime: 'image/png',
      alt: 'Proyecto destacado',
      position: 0,
      url: '/api/assets/site/p.png',
    };
    const galleriesValue: SiteImageGalleries = {
      ...emptySiteImageGalleries(),
      projects: [image],
    };
    galleries.getSiteImageGalleries.mockResolvedValue(galleriesValue);

    render(await WebProyectosPage());

    expect(screen.getByAltText('Proyecto destacado')).toHaveAttribute('src', '/api/assets/site/p.png');
  });
});
