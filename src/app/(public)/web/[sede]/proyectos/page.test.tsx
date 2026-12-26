import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeProject } from '@/features/projects/__tests__/fixtures';
import { emptySiteImageGalleries } from '@/features/site/domain/site-image';

const useCase = vi.hoisted(() => ({ getPublicProjectsForSedeSlug: vi.fn() }));
const galleries = vi.hoisted(() => ({ getSiteImageGalleries: vi.fn() }));
const navigation = vi.hoisted(() => ({ notFound: vi.fn() }));

vi.mock('@/features/projects/application/get-public-projects', () => ({
  getPublicProjectsForSedeSlug: useCase.getPublicProjectsForSedeSlug,
}));
vi.mock('@/features/site/application/get-public-site', () => ({
  getSiteImageGalleries: galleries.getSiteImageGalleries,
}));
vi.mock('next/navigation', () => ({ notFound: navigation.notFound }));

import WebSedeProyectosPage from './page';

function params(sede: string): { params: Promise<{ sede: string }> } {
  return { params: Promise.resolve({ sede }) };
}

const sede = {
  id: 'sede-1',
  name: 'Templo',
  slug: 'templo',
  location: null,
  city: null,
  address: null,
  pastorName: 'Ana',
  pastorEmail: 'ana@gracia.org',
  logoKey: null,
  siteTitle: null,
  contactEmail: null,
  phone: null,
};

describe('WebSedeProyectosPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    galleries.getSiteImageGalleries.mockResolvedValue(emptySiteImageGalleries());
    useCase.getPublicProjectsForSedeSlug.mockResolvedValue({
      sede,
      projects: [makeProject({ sedeId: 'sede-1' })],
      currency: 'COP',
    });
    navigation.notFound.mockImplementation(() => {
      throw new Error('NOT_FOUND');
    });
  });

  it('muestra solo los proyectos de la sede', async () => {
    render(await WebSedeProyectosPage(params('templo')));

    expect(useCase.getPublicProjectsForSedeSlug).toHaveBeenCalledWith('templo');
    expect(galleries.getSiteImageGalleries).toHaveBeenCalledWith('sede-1');
    expect(screen.getByRole('heading', { level: 1, name: 'Proyectos de Templo' })).toBeVisible();
    expect(screen.getByRole('link', { name: /Proyecto uno/ })).toHaveAttribute(
      'href',
      '/web/templo/proyectos/proyecto-uno',
    );
  });

  it('da 404 para sede inexistente sin consultar galerías', async () => {
    useCase.getPublicProjectsForSedeSlug.mockResolvedValue(null);

    await expect(WebSedeProyectosPage(params('otra'))).rejects.toThrow('NOT_FOUND');
    expect(galleries.getSiteImageGalleries).not.toHaveBeenCalled();
  });
});
