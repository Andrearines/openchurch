import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublishedPost } from '@/features/blog/__tests__/fixtures';
import { emptySiteImageGalleries, type PublicSiteImage, type SiteImageGalleries } from '@/features/site/domain/site-image';

const useCase = vi.hoisted(() => ({ getPublishedPosts: vi.fn() }));
const galleries = vi.hoisted(() => ({ getSiteImageGalleries: vi.fn() }));

vi.mock('@/features/blog/application/get-published-posts', () => ({
  getPublishedPosts: useCase.getPublishedPosts,
}));
vi.mock('@/features/site/application/get-public-site', () => ({
  getSiteImageGalleries: galleries.getSiteImageGalleries,
}));

import WebBlogPage from './page';

describe('WebBlogPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    galleries.getSiteImageGalleries.mockResolvedValue(emptySiteImageGalleries());
  });

  it('muestra solo artículos publicados globales con enlaces al detalle', async () => {
    useCase.getPublishedPosts.mockResolvedValue([
      makePublishedPost({ id: 'p1', sedeId: null }),
      makePublishedPost({ id: 'p2', sedeId: null, slug: 'otro', title: 'Otro artículo' }),
    ]);

    render(await WebBlogPage());

    expect(useCase.getPublishedPosts).toHaveBeenCalledWith(null);
    expect(screen.getByRole('heading', { level: 1, name: 'Blog' })).toBeVisible();
    expect(screen.getAllByRole('link', { name: /Artículo publicado|Otro artículo/ })).toHaveLength(2);
    expect(screen.getByRole('link', { name: /Artículo publicado/ })).toHaveAttribute(
      'href',
      '/web/blog/articulo-publicado',
    );
  });

  it('muestra estado vacío sin inventar artículos', async () => {
    useCase.getPublishedPosts.mockResolvedValue([]);

    render(await WebBlogPage());

    expect(screen.getByText(/Todavía no hay artículos publicados/)).toBeVisible();
  });

  it('muestra el marco de la galería de blog con la primera imagen ordenada', async () => {
    useCase.getPublishedPosts.mockResolvedValue([]);
    const image: PublicSiteImage = {
      id: 'blog-1',
      slot: 'blog',
      objectKey: 'site/blog.png',
      mime: 'image/png',
      alt: 'Artículo destacado de la comunidad',
      position: 0,
      url: '/api/assets/site/blog.png',
    };
    const galleriesValue: SiteImageGalleries = {
      ...emptySiteImageGalleries(),
      blog: [image],
    };
    galleries.getSiteImageGalleries.mockResolvedValue(galleriesValue);

    render(await WebBlogPage());

    expect(screen.getByAltText('Artículo destacado de la comunidad')).toHaveAttribute(
      'src',
      '/api/assets/site/blog.png',
    );
  });
});
