import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeProject } from '@/features/projects/__tests__/fixtures';

const useCase = vi.hoisted(() => ({ getPublicProjectForSedeSlug: vi.fn() }));
const navigation = vi.hoisted(() => ({ notFound: vi.fn() }));

vi.mock('@/features/projects/application/get-public-project', () => ({
  getPublicProjectForSedeSlug: useCase.getPublicProjectForSedeSlug,
}));
vi.mock('next/navigation', () => ({ notFound: navigation.notFound }));

import WebSedeProyectoPage from './page';

function params(sede: string, slug: string) {
  return { params: Promise.resolve({ sede, slug }) };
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
};

describe('WebSedeProyectoPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useCase.getPublicProjectForSedeSlug.mockResolvedValue({
      sede,
      project: makeProject({ sedeId: 'sede-1' }),
      currency: 'COP',
    });
    navigation.notFound.mockImplementation(() => {
      throw new Error('NOT_FOUND');
    });
  });

  it('muestra el detalle con enlace de ofrendas de esa sede', async () => {
    render(await WebSedeProyectoPage(params('templo', 'proyecto-uno')));

    expect(useCase.getPublicProjectForSedeSlug).toHaveBeenCalledWith('templo', 'proyecto-uno');
    expect(screen.getByRole('link', { name: 'Ofrendar' })).toHaveAttribute(
      'href',
      '/web/templo/ofrendar',
    );
    expect(screen.getByRole('link', { name: 'Volver a proyectos' })).toHaveAttribute(
      'href',
      '/web/templo/proyectos',
    );
  });

  it('da 404 si el proyecto no es de la sede', async () => {
    useCase.getPublicProjectForSedeSlug.mockResolvedValue(null);

    await expect(WebSedeProyectoPage(params('templo', 'otro'))).rejects.toThrow('NOT_FOUND');
  });
});
