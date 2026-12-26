import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublishedPost } from '@/features/blog/__tests__/fixtures';
import { emptySiteImageGalleries } from '@/features/site/domain/site-image';

const useCase = vi.hoisted(() => ({ getPublishedPostsForSedeSlug: vi.fn() }));
const galleries = vi.hoisted(() => ({ getSiteImageGalleries: vi.fn() }));
const navigation = vi.hoisted(() => ({ notFound: vi.fn() }));

vi.mock('@/features/blog/application/get-published-posts', () => ({
  getPublishedPostsForSedeSlug: useCase.getPublishedPostsForSedeSlug,
}));
vi.mock('@/features/site/application/get-public-site', () => ({
  getSiteImageGalleries: galleries.getSiteImageGalleries,
}));
vi.mock('next/navigation', () => ({ notFound: navigation.notFound }));

import WebSedeBlogPage from './page';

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

describe('WebSedeBlogPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    galleries.getSiteImageGalleries.mockResolvedValue(emptySiteImageGalleries());
    navigation.notFound.mockImplementation(() => {
      throw new Error('NOT_FOUND');
    });
  });

  it('muestra solo los artículos de la sede del slug', async () => {
    useCase.getPublishedPostsForSedeSlug.mockResolvedValue({
      sede,
      posts: [makePublishedPost({ sedeId: 'sede-1' })],
    });

    render(await WebSedeBlogPage(params('templo')));

    expect(useCase.getPublishedPostsForSedeSlug).toHaveBeenCalledWith('templo');
    expect(galleries.getSiteImageGalleries).toHaveBeenCalledWith('sede-1');
    expect(screen.getByRole('heading', { level: 1, name: 'Blog de Templo' })).toBeVisible();
    expect(screen.getByRole('link', { name: /Artículo publicado/ })).toHaveAttribute(
      'href',
      '/web/templo/blog/articulo-publicado',
    );
  });

  it('da 404 para una sede inexistente sin consultar galerías', async () => {
    useCase.getPublishedPostsForSedeSlug.mockResolvedValue(null);

    await expect(WebSedeBlogPage(params('otra'))).rejects.toThrow('NOT_FOUND');
    expect(galleries.getSiteImageGalleries).not.toHaveBeenCalled();
  });
});
