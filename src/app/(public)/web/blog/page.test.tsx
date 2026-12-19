import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublishedPost } from '@/features/blog/__tests__/fixtures';

const useCase = vi.hoisted(() => ({ getPublishedPosts: vi.fn() }));

vi.mock('@/features/blog/application/get-published-posts', () => ({
  getPublishedPosts: useCase.getPublishedPosts,
}));

import WebBlogPage from './page';

describe('WebBlogPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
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
});
