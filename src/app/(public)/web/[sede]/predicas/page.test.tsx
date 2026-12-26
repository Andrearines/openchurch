import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublishedSermon } from '@/features/sermons/__tests__/fixtures';
import { emptySiteImageGalleries } from '@/features/site/domain/site-image';

const useCase = vi.hoisted(() => ({ getPublishedSermonsForSedeSlug: vi.fn() }));
const galleries = vi.hoisted(() => ({ getSiteImageGalleries: vi.fn() }));
const navigation = vi.hoisted(() => ({ notFound: vi.fn() }));

vi.mock('@/features/sermons/application/get-published-sermons', () => ({
  getPublishedSermonsForSedeSlug: useCase.getPublishedSermonsForSedeSlug,
}));
vi.mock('@/features/site/application/get-public-site', () => ({
  getSiteImageGalleries: galleries.getSiteImageGalleries,
}));
vi.mock('next/navigation', () => ({ notFound: navigation.notFound }));

import WebSedePredicasPage from './page';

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

describe('WebSedePredicasPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    galleries.getSiteImageGalleries.mockResolvedValue(emptySiteImageGalleries());
    navigation.notFound.mockImplementation(() => {
      throw new Error('NOT_FOUND');
    });
  });

  it('muestra solo las prédicas de la sede del slug', async () => {
    useCase.getPublishedSermonsForSedeSlug.mockResolvedValue({
      sede,
      sermons: [makePublishedSermon({ sedeId: 'sede-1' })],
    });

    render(await WebSedePredicasPage(params('templo')));

    expect(useCase.getPublishedSermonsForSedeSlug).toHaveBeenCalledWith('templo');
    expect(galleries.getSiteImageGalleries).toHaveBeenCalledWith('sede-1');
    expect(screen.getByRole('heading', { level: 1, name: 'Prédicas de Templo' })).toBeVisible();
    expect(screen.getByRole('link', { name: /Prédica publicada/ })).toHaveAttribute(
      'href',
      '/web/templo/predicas/predica-publicada',
    );
  });

  it('da 404 para una sede inexistente sin consultar galerías', async () => {
    useCase.getPublishedSermonsForSedeSlug.mockResolvedValue(null);

    await expect(WebSedePredicasPage(params('otra'))).rejects.toThrow('NOT_FOUND');
    expect(galleries.getSiteImageGalleries).not.toHaveBeenCalled();
  });
});
